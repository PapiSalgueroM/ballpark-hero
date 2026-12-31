import { Component, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
/* Round 1047: the page loads the training ground when it is opened (a lazy
   chunk). Importing it here keeps it in the module cache, so the press and
   the load settle inside one act (openTraining below). */
import '@/components/soccer-career/TrainingPanel';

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
import { readSoccerCareerReceipt, soccerCareerReceiptKey } from '@/lib/soccerCareerSaveReceipt';
import { settlePendingSaves } from '@/lib/safeStorage';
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
const warning = (view: ReturnType<typeof render>) => view.container.querySelector<HTMLElement>('[data-soccer-save-status="failed"]');
const retryButton = (view: ReturnType<typeof render>) =>
  within(warning(view)!).getByRole('button', { name: 'Retry save' });
// Only calculate visibility and the accessible name for the matching button.
// Querying the entire creator recomputes every unrelated control on each press.
function labelledButton(view: ReturnType<typeof render>, name: RegExp) {
  const button = view.getByText(name, { selector: 'button' });
  expect(button).toHaveAccessibleName(name);
  expect(button).toBeVisible();
  expect(button).toBeEnabled();
  return button;
}
function assertWarning(view: ReturnType<typeof render>) {
  expect(warning(view)).toHaveAttribute('role', 'alert'); expect(warning(view)).toHaveTextContent(notice);
  expect(retryButton(view)).toBeEnabled();
  expect(view.queryByText('TEST: route crashed')).toBeNull();
}
function pressNext(view: ReturnType<typeof render>) {
  const button = view.container.querySelector('[data-career-action-bar] button');
  expect(button).toBeInstanceOf(HTMLButtonElement); fireEvent.click(button!);
}
function retry(view: ReturnType<typeof render>) { fireEvent.click(retryButton(view)); }
function noReplay() {
  expect(Math.random).not.toHaveBeenCalled(); expect(recordActivity).not.toHaveBeenCalled(); expect(recordStreakDay).not.toHaveBeenCalled();
}
function clearReplayCounts() { vi.mocked(Math.random).mockClear(); vi.mocked(recordActivity).mockClear(); vi.mocked(recordStreakDay).mockClear(); }
async function openTraining(view: ReturnType<typeof render>) {
  await act(async () => {
    const opener = view.container.querySelector<HTMLButtonElement>('[data-career-utility="training"]');
    expect(opener).toHaveAccessibleName('Open the training ground');
    expect(opener).toBeVisible();
    expect(opener).toBeEnabled();
    fireEvent.click(opener!);
    await import('@/components/soccer-career/TrainingPanel');
  });
  return within(view.getByRole('dialog', { name: 'Training ground' }));
}
async function bankSprint(view: ReturnType<typeof render>) {
  finishSprint(await openTraining(view), view);
}
function finishSprint(training: Awaited<ReturnType<typeof openTraining>>, view: ReturnType<typeof render>) {
  fireEvent.click(training.getByRole('button', { name: /Sprint Burst/ }));
  fireEvent.click(training.getByRole('button', { name: /Tap to start the 5 second sprint/ }));
  // The running track stays mounted. Check the count on every tap without
  // recalculating accessible names for the entire career screen 25 times.
  const track = training.getByRole('button', { name: /GO GO GO/ });
  for (let i = 1; i <= 25; i++) {
    fireEvent.click(track);
    expect(track).toBeInTheDocument();
    expect(track).toHaveTextContent(new RegExp('\\b' + i + 'GO GO GO'));
  }
  act(() => { vi.advanceTimersByTime(5000); });
  expect(view.container.querySelector('[data-training-score]')).toHaveTextContent('80');
  fireEvent.click(training.getByRole('button', { name: 'Bank the session' }));
  fireEvent.click(training.getByRole('button', { name: 'Back to your career' }));
}
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-07T12:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.52); vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); window.scrollTo = vi.fn();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Soccer Career failed write recovery', () => {
  describe('season checkpoint after training', () => {
    let m: ReturnType<typeof mount>;
    let training: Awaited<ReturnType<typeof openTraining>>;
    beforeEach(async () => {
      m = mount();
      expect(localStorage.getItem(CHECKPOINT)).toBeNull();
      training = await openTraining(m.view);
    });

    it('keeps the last verified season only when a newer season save succeeds', () => {
      finishSprint(training, m.view);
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
  });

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
    expect(m.view.container.querySelector('[data-soccer-admitted]')).toBeNull();
    expect(m.attempts).toHaveLength(3); expect(new Set(m.attempts).size).toBe(1); expect(localStorage.getItem(KEY)).toBe(m.raw);
    expect(m.removes).not.toHaveBeenCalledWith(KEY); expect(localStorage.getItem(FENCE)).toBeNull(); expect(toast.error).toHaveBeenCalledTimes(1); noReplay(); expect(recordCompletion).not.toHaveBeenCalled();
  });
  it('retries the actually earned training result exactly once and restores it on the next mount', async () => {
    const m = mount(), before = read(), oldBytes = localStorage.getItem(KEY), expected = copy(E.applyTrainingResult(copy(before), 'pace', 80));
    const fenceBefore = localStorage.getItem(FENCE); expect(fenceBefore).not.toBeNull();
    const beforeTime = localStorage.getItem(soccerCareerReceiptKey(KEY));
    expect(readSoccerCareerReceipt(localStorage, KEY, oldBytes!).playedAt).toBeNull();
    vi.mocked(toast.error).mockReturnValueOnce('training-save-warning');
    m.refuse(true); await bankSprint(m.view);
    expect(toast.dismiss).not.toHaveBeenCalled();
    expect(localStorage.getItem(soccerCareerReceiptKey(KEY))).toBe(beforeTime); assertWarning(m.view); expect(localStorage.getItem(FENCE)).toBe(fenceBefore);
    expect(localStorage.getItem(KEY)).toBe(oldBytes); expect(JSON.parse(m.attempts[m.attempts.length - 1])).toEqual(expected);
    expect(expected.statBoostNextSeason.pace).toBe((before.statBoostNextSeason.pace || 0) + 2); const attempts = m.attempts.length;
    expect(m.view.container.querySelector('[data-soccer-admitted]')).toBeNull();
    clearReplayCounts(); m.refuse(false); retry(m.view);
    expect(m.attempts).toHaveLength(attempts + 1); expect(read()).toEqual(expected); expect(warning(m.view)).toBeNull(); noReplay();
    expect(m.view.container.querySelector('[data-soccer-admitted]')).toBeInTheDocument();
    expect(toast.dismiss).toHaveBeenCalledExactlyOnceWith('training-save-warning');
    expect(recordCompletion).not.toHaveBeenCalled(); expect(m.removes).not.toHaveBeenCalledWith(KEY);
    m.view.unmount(); vi.restoreAllMocks(); vi.spyOn(Math, 'random').mockReturnValue(0.52);
    const played = readSoccerCareerReceipt(localStorage, KEY, localStorage.getItem(KEY)!);
    expect(played.playedAt).toBeTruthy();
    expect(played.visit).toMatchObject({ overall: before.overall, trained: false });
    const restored = mount(read()); expect(read()).toEqual(expected); expect(warning(restored.view)).toBeNull();
    expect(readSoccerCareerReceipt(localStorage, KEY, localStorage.getItem(KEY)!).playedAt).toBe(played.playedAt);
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
    fireEvent.click(labelledButton(m.view, /New Career/));
    const startOver = () => within(m.view.getByRole('dialog', { name: 'Start a new career?' }))
      .getByRole('button', { name: 'Keep Copy & Start Over' });
    fireEvent.click(startOver());
    expect(warning(m.view)).not.toBeNull(); expect(localStorage.getItem(KEY)).toBe(before);
    expect(m.removes).not.toHaveBeenCalledWith(KEY);
    m.refuse(false);
    fireEvent.click(startOver());
    expect(warning(m.view)).toBeNull(); expect(localStorage.getItem(KEY)).toBeNull(); expect(m.removes.mock.calls.filter(call => call[0] !== FENCE)).toEqual([[KEY]]); expect(localStorage.getItem(FENCE)).not.toBeNull();
    expect(Object.keys(localStorage).some(key => key.startsWith(KEY + '.broken-') && localStorage.getItem(key) === latest)).toBe(true);
    m.refuse(true);
    // These form fields are independent. Batch their input events before
    // the roll so the entire country list only needs one extra render.
    act(() => {
      fireEvent.change(m.view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Replacement Tester' } });
      const selectors = m.view.container.querySelectorAll('select');
      for (const [index, value] of ['England', 'CM', '2020-24'].entries()) fireEvent.change(selectors[index], { target: { value } });
    });
    fireEvent.click(labelledButton(m.view, /Generate Starting Potential/)); act(() => { vi.advanceTimersByTime(3000); });
    fireEvent.click(labelledButton(m.view, /Begin Career/)); assertWarning(m.view);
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
