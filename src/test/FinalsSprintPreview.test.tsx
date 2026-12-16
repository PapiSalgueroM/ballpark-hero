import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AlphabetSprint from '@/pages/AlphabetSprint';
import { hasPendingSaves, safeLocalStorage, settlePendingSaves } from '@/lib/safeStorage';
import {
  createPilotRun, currentPilotPrompt, pilotScore, pilotStorageKey, readPilotRun, updatePilotRun,
  type PilotMode, type PilotSport,
} from '@/lib/sportChallengePilot';

const external = vi.hoisted(() => ({ pool: vi.fn(), share: vi.fn() }));
vi.mock('@/lib/alphabetSprint', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/alphabetSprint')>(),
  fetchSprintPool: external.pool,
}));
vi.mock('@/lib/share', () => ({ shareResult: external.share }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/lib/completions', () => ({ getCurrentPlayerName: () => '', recordCompletion: vi.fn() }));

const START = Date.parse('2026-06-14T16:00:00.000Z');
const PREVIEW = '/alphabet-sprint?preview=finals';
const dailyKey = pilotStorageKey('soccer', 'daily');
const practiceKey = pilotStorageKey('nba', 'practice');
const previousLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
let now = START;

beforeEach(() => {
  now = START;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  external.pool.mockResolvedValue([]);
  external.share.mockClear();
});

afterEach(() => {
  cleanup();
  if (previousLocks) Object.defineProperty(navigator, 'locks', previousLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  safeLocalStorage.removeItem(dailyKey);
  safeLocalStorage.removeItem(practiceKey);
  vi.restoreAllMocks();
  external.pool.mockClear();
});

function show(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AlphabetSprint /></MemoryRouter>);
}

function activeClue() {
  return within(screen.getByRole('region', { name: 'Current round' })).getByRole('heading');
}

function receipt(sport: PilotSport = 'soccer', mode: PilotMode = 'daily') {
  return readPilotRun(safeLocalStorage.getItem(pilotStorageKey(sport, mode)), sport, mode, now)!;
}

function submit(team: string) {
  const input = screen.getByRole('textbox', { name: 'Team name' }) as HTMLInputElement;
  fireEvent.change(input, { target: { value: team } });
  fireEvent.submit(input.form!);
}

describe('Alphabet Sprint Finals preview', () => {
  it('opens from the standard game even if its player pool cannot load and restores selector focus', async () => {
    show('/alphabet-sprint');

    expect(await screen.findByRole('heading', { name: /^alphabet sprint$/i })).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: 'Try the Finals Sprint preview' }));

    expect(await screen.findByRole('heading', { name: 'Finals Sprint preview' })).toBeVisible();
    expect(external.pool).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/correct 15-point answer/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'How to play Finals Sprint' }));
    const guide = await screen.findByRole('dialog', { name: 'Finals Sprint rules' });
    expect(guide).toHaveTextContent('Defer sends one clue to the end');
    fireEvent.click(within(guide).getByRole('button', { name: /let’s play|let's play/i }));

    fireEvent.click(screen.getByRole('button', { name: 'NBA' }));
    expect(screen.getByRole('button', { name: 'NBA' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'NBA' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(screen.getByRole('button', { name: 'Practice' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
    expect(activeClue()).toHaveTextContent(/NBA Finals/);
    expect(screen.getByRole('textbox', { name: 'Team name' })).toHaveFocus();
    expect(screen.getByRole('timer')).toHaveTextContent('60s');
  });

  it('restores a daily answer and defer after remount, then shares only the completed score', async () => {
    const mounted = show(PREVIEW);
    fireEvent.click(await screen.findByRole('button', { name: 'Start daily preview' }));

    const first = currentPilotPrompt(receipt())!;
    submit(first.finalists[0]);
    expect(receipt().answers).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('earns');
    fireEvent.click(screen.getByRole('button', { name: 'Defer clue' }));
    const next = currentPilotPrompt(receipt())!;
    expect(screen.getByRole('button', { name: 'Defer used' })).toBeDisabled();

    mounted.unmount();
    now = START + 12000;
    show(PREVIEW);
    expect(await screen.findByRole('heading', { name: next.text })).toBeVisible();
    expect(screen.getByRole('timer')).toHaveTextContent('48s');
    expect(screen.getByRole('button', { name: 'Defer used' })).toBeDisabled();

    now = START + 60001;
    fireEvent(window, new Event('focus'));
    const result = await screen.findByRole('region', { name: 'Round results' });
    expect(within(result).getByRole('heading')).toHaveTextContent(first.points + ' points');
    expect(within(result).getByRole('heading')).toHaveFocus();
    expect(JSON.parse(localStorage.getItem(dailyKey)!).completed).toBe(true);
    expect(screen.queryByRole('button', { name: 'Start daily preview' })).toBeNull();
    fireEvent.click(within(result).getByText('Show recap and sources'));
    expect(within(result).getAllByRole('link', { name: /^Source for/ })).toHaveLength(6);
    expect(within(result).getByText(new RegExp(first.finalists[0] + ' ·'))).toBeVisible();

    fireEvent.click(within(result).getByRole('button', { name: 'Share score' }));
    expect(external.share).toHaveBeenCalledExactlyOnceWith(
      'Soccer Finals Sprint · Daily preview\n' + pilotScore(receipt()) + ' points',
      'Finals Sprint preview',
    );

    const completedDay = receipt().day;
    now = START + 86400000;
    fireEvent(window, new Event('focus'));
    fireEvent.click(await screen.findByRole('button', { name: 'Start daily preview' }));
    expect(receipt().day).not.toBe(completedDay);
    expect(receipt().answers).toHaveLength(0);
  });

  it('checks a queued typed answer against the latest locked clue before crediting it', async () => {
    const queue: Array<() => void> = [];
    const request = vi.fn((_key: string, callback: () => void) => new Promise<void>(resolve => {
      queue.push(() => { callback(); resolve(); });
    }));
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
    show(PREVIEW);
    fireEvent.click(await screen.findByRole('button', { name: 'Start daily preview' }));
    expect(request).toHaveBeenLastCalledWith(dailyKey, expect.any(Function));
    act(() => queue.shift()!());

    const visible = receipt();
    const oldClue = currentPilotPrompt(visible)!;
    submit(oldClue.finalists[0]);
    const fromAnotherTab = updatePilotRun(visible, { type: 'defer' }, now).run;
    localStorage.setItem(dailyKey, JSON.stringify(fromAnotherTab));

    act(() => queue.shift()!());
    expect(activeClue()).toHaveTextContent(currentPilotPrompt(fromAnotherTab)!.text);
    expect(screen.getByRole('status')).toHaveTextContent('The clue changed');
    expect(receipt()).toEqual(fromAnotherTab);
    expect(pilotScore(receipt())).toBe(0);
  });

  it.each(['throws', 'ignores'] as const)('holds the daily board and retries the same answer and finish when storage %s', async (failure) => {
    const write = Storage.prototype.setItem;
    const attempts: string[] = [];
    let denied = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === dailyKey) {
        attempts.push(value);
        if (denied) {
          if (failure === 'throws') throw new DOMException('Storage full', 'QuotaExceededError');
          return;
        }
      }
      write.call(this, key, value);
    });
    show(PREVIEW);
    const start = await screen.findByRole('button', { name: 'Start daily preview' });
    fireEvent.click(start);
    expect(screen.getByRole('alert')).toHaveTextContent('could not start');
    expect(localStorage.getItem(dailyKey)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Current round' })).toBeNull();
    denied = false;
    fireEvent.click(start);
    const first = currentPilotPrompt(receipt())!;
    const started = localStorage.getItem(dailyKey);
    denied = true;
    submit(first.finalists[0]);
    expect(screen.getByRole('alert')).toHaveTextContent('could not save this move');
    expect(activeClue()).toHaveTextContent(first.text);
    expect(screen.getByRole('textbox', { name: 'Team name' })).toHaveValue(first.finalists[0]);
    expect(localStorage.getItem(dailyKey)).toBe(started);
    denied = false;
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(receipt().answers).toHaveLength(1);
    expect(attempts.slice(-2)).toEqual([localStorage.getItem(dailyKey), localStorage.getItem(dailyKey)]);
    const accepted = localStorage.getItem(dailyKey);
    denied = true;
    now += 61000;
    fireEvent(window, new Event('focus'));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save the finish');
    expect(screen.queryByRole('region', { name: 'Round results' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Share score' })).toBeNull();
    expect(screen.getByRole('timer')).toHaveTextContent('0s');
    expect(localStorage.getItem(dailyKey)).toBe(accepted);
    denied = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry saving result' }));
    expect(await screen.findByRole('region', { name: 'Round results' })).toBeVisible();
    expect(attempts.slice(-2)).toEqual([localStorage.getItem(dailyKey), localStorage.getItem(dailyKey)]);
    expect(JSON.parse(localStorage.getItem(dailyKey)!).completed).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(pilotScore(receipt())).toBe(first.points);
  });

  it('settles an expired daily on reopen only after its exact result is stored', async () => {
    const started = createPilotRun('soccer', 'daily', START);
    const first = currentPilotPrompt(started)!;
    const accepted = updatePilotRun(started, { type: 'answer', text: first.finalists[0] }, START).run;
    const before = JSON.stringify(accepted);
    localStorage.setItem(dailyKey, before);
    now = accepted.deadline + 1;

    const write = Storage.prototype.setItem;
    const attempts: string[] = [];
    let denied = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === dailyKey) {
        attempts.push(value);
        if (denied) return;
      }
      write.call(this, key, value);
    });
    const mounted = show(PREVIEW);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save the finish');
    expect(screen.queryByRole('region', { name: 'Round results' })).toBeNull();
    expect(localStorage.getItem(dailyKey)).toBe(before);
    expect(attempts).toEqual([JSON.stringify({ ...accepted, completed: true })]);

    denied = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry saving result' }));
    expect(await screen.findByRole('heading', { name: first.points + ' points' })).toBeVisible();
    const settled = localStorage.getItem(dailyKey);
    expect(attempts).toEqual([settled, settled]);

    mounted.unmount();
    show(PREVIEW);
    expect(await screen.findByRole('heading', { name: first.points + ' points' })).toBeVisible();
    expect(localStorage.getItem(dailyKey)).toBe(settled);
    expect(attempts).toEqual([settled, settled]);
  });

  it('opens a new daily at Eastern midnight even if the previous timeout could not save', async () => {
    const midnight = Date.parse('2026-06-15T04:00:00.000Z');
    now = midnight - 90000;
    show(PREVIEW);
    fireEvent.click(await screen.findByRole('button', { name: 'Start daily preview' }));
    const previous = receipt();
    const previousRaw = localStorage.getItem(dailyKey);

    const write = Storage.prototype.setItem;
    let denied = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (!denied || key !== dailyKey) write.call(this, key, value);
    });
    now = previous.deadline + 1;
    fireEvent(window, new Event('focus'));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save the finish');
    expect(localStorage.getItem(dailyKey)).toBe(previousRaw);

    now = midnight;
    fireEvent(window, new Event('focus'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem(dailyKey)).toBe(previousRaw);
    denied = false;
    fireEvent.click(screen.getByRole('button', { name: 'Start daily preview' }));
    expect(receipt().day).not.toBe(previous.day);
    expect(receipt().answers).toHaveLength(0);
    expect(screen.getByRole('timer')).toHaveTextContent('60s');
  });

  it.each(['silent', 'quota'] as const)('continues a Practice round after %s refusals and retries the exact result', async fault => {
    const write = Storage.prototype.setItem;
    const attempts: string[] = [];
    let deny = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === practiceKey) {
        attempts.push(value);
        if (deny) {
          if (fault === 'quota') throw new DOMException('Practice quota fixture', 'QuotaExceededError');
          return;
        }
      }
      write.call(this, key, value);
    });
    const route = PREVIEW + '&sport=nba&mode=practice';
    const mounted = show(route);
    fireEvent.click(await screen.findByRole('button', { name: 'Start practice' }));
    const started = JSON.parse(attempts[0]);
    expect(localStorage.getItem(practiceKey)).toBeNull();
    const first = currentPilotPrompt(started)!;
    submit(first.finalists[0]);
    expect(screen.getByRole('region', { name: 'Current round' })).toBeVisible();
    const answered = JSON.parse(attempts.at(-1)!);
    expect(answered.answers).toHaveLength(1);
    const second = currentPilotPrompt(answered)!;
    expect(activeClue()).toHaveTextContent(second.text);
    submit(second.finalists.find(name => name !== first.finalists[0])!);
    expect(JSON.parse(attempts.at(-1)!).answers).toHaveLength(2);
    expect(hasPendingSaves()).toBe(true);

    now = started.deadline + 1;
    fireEvent(window, new Event('focus'));
    const result = await screen.findByRole('region', { name: 'Round results' });
    expect(result).toHaveTextContent('2/6 solved');
    const terminal = attempts.at(-1)!;
    expect(localStorage.getItem(practiceKey)).toBeNull();
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(attempts.at(-1)).toBe(terminal);
    deny = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry practice save' }));
    expect(attempts.slice(-2)).toEqual([terminal, terminal]);
    expect(localStorage.getItem(practiceKey)).toBe(terminal);
    expect(hasPendingSaves()).toBe(false);

    mounted.unmount();
    show(route);
    expect(await screen.findByRole('region', { name: 'Round results' })).toHaveTextContent('2/6 solved');
    expect(localStorage.getItem(practiceKey)).toBe(terminal);
  });

  it.each(['silent', 'quota'] as const)('keeps a peer’s accepted Practice move after this tab’s %s refusal', async fault => {
    const opened = createPilotRun('nba', 'practice', START);
    const initial = JSON.stringify(opened);
    localStorage.setItem(practiceKey, initial);
    const write = Storage.prototype.setItem;
    const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key !== practiceKey) write.call(this, key, value);
      else if (fault === 'quota') throw new DOMException('Practice quota fixture', 'QuotaExceededError');
    });
    show(PREVIEW + '&sport=nba&mode=practice');
    await screen.findByRole('region', { name: 'Current round' });
    submit(currentPilotPrompt(opened)!.finalists[0]);
    expect(hasPendingSaves()).toBe(true);
    expect(localStorage.getItem(practiceKey)).toBe(initial);
    const peer = updatePilotRun(opened, { type: 'defer' }, START).run;
    const peerBytes = JSON.stringify(peer);
    expect(peerBytes).not.toBe(initial);
    write.call(localStorage, practiceKey, peerBytes);
    fireEvent.click(screen.getByRole('button', { name: 'Retry practice save' }));
    expect(localStorage.getItem(practiceKey)).toBe(peerBytes);
    expect(denied.mock.calls.filter(([key]) => key === practiceKey)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Defer used' })).toBeDisabled();
    expect(hasPendingSaves()).toBe(false);
  });

  it('keeps the practice round playable and replayable when the browser refuses storage writes', async () => {
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === practiceKey) throw new DOMException('Storage full', 'QuotaExceededError');
      write.call(this, key, value);
    });
    show(PREVIEW + '&sport=nba&mode=practice');
    fireEvent.click(await screen.findByRole('button', { name: 'Start practice' }));
    expect(localStorage.getItem(practiceKey)).toBeNull();
    submit(currentPilotPrompt(receipt('nba', 'practice'))!.finalists[0]);
    expect(receipt('nba', 'practice').answers).toHaveLength(1);

    now = START + 60001;
    fireEvent(window, new Event('focus'));
    fireEvent.click(await screen.findByRole('button', { name: 'Play again' }));
    expect(receipt('nba', 'practice').answers).toHaveLength(0);
    expect(activeClue()).toBeVisible();
    expect(screen.getByRole('timer')).toHaveTextContent('60s');
  });
});
