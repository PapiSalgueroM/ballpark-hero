import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CbbDynastyBoard from '@/components/cbb-dynasty/CbbDynastyBoard';
import CfbDynastyBoard from '@/components/cfb-dynasty/CfbDynastyBoard';
import { careerSaveLockName } from '@/lib/careerSaveLock';
import { settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const originalSet = Storage.prototype.setItem;
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
const sports = [
  { path: '/cfb-dynasty', key: 'cfb-dynasty-save-v1', Board: CfbDynastyBoard, turn: 'Week', program: /^Alabama Prestige/ },
  { path: '/cbb-dynasty', key: 'cbb-dynasty-save-v1', Board: CbbDynastyBoard, turn: 'Round', program: /^Duke Prestige/ },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  localStorage.clear();
});

function queueLocks() {
  const callbacks: Array<() => void> = [];
  const request = vi.fn((_name: string, _options: { mode: string }, commit: () => unknown) =>
    new Promise(resolve => callbacks.push(() => resolve(commit()))));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    release: async () => {
      const next = callbacks.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(); });
    },
  };
}

describe.each(sports)('$path save claims', ({ path, key, Board, turn, program }) => {
  function start() {
    render(<Board />);
    fireEvent.click(screen.getByRole('button', { name: program }));
    return localStorage.getItem(key)!;
  }
  const turnButton = (number: number) => ({ name: `Play ${turn} ${number}` });
  const lockName = `dukb-career-save:${key}`;

  it('plays once under the same claim as recovery and retries the exact refused score', async () => {
    const opening = start();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const lock = queueLocks();
    const random = vi.spyOn(Math, 'random');
    const writes: string[] = [];
    let refused = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key) {
        writes.push(value);
        if (refused) throw new DOMException('Quota', 'QuotaExceededError');
      }
      originalSet.call(this, name, value);
    });

    fireEvent.click(screen.getByRole('button', turnButton(1)));
    fireEvent.click(screen.getByRole('button', turnButton(1)));
    expect(lock.request).toHaveBeenCalledExactlyOnceWith(lockName, { mode: 'exclusive' }, expect.any(Function));
    expect(careerSaveLockName(path, key)).toBe(lockName);
    expect(random).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
    expect(localStorage.getItem(key)).toBe(opening);
    expect(settlePendingSaves()).toBe(false);

    await lock.release();
    expect(screen.getByRole('alert')).toHaveTextContent('Your dynasty could not be saved');
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0]).st.round).toBe(JSON.parse(opening).st.round + 1);
    expect(localStorage.getItem(key)).toBe(opening);
    const draws = random.mock.calls.length;
    refused = false;

    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(settlePendingSaves()).toBe(false);
    await lock.release();
    expect(lock.request).toHaveBeenCalledTimes(2);
    expect(writes).toEqual([writes[0], writes[0]]);
    expect(random).toHaveBeenCalledTimes(draws);
    expect(localStorage.getItem(key)).toBe(writes[0]);
    expect(screen.getByRole('button', turnButton(2))).toBeVisible();
    expect(settlePendingSaves()).toBe(true);
  });

  it.each(['play', 'reset'])('refuses a queued %s after recovery replaces the source bytes', async action => {
    const opening = start();
    if (action === 'play') fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const lock = queueLocks();
    const random = vi.spyOn(Math, 'random');
    const command = action === 'play' ? turnButton(1) : { name: 'Fire yourself and start over' };
    fireEvent.click(screen.getByRole('button', command));
    expect(lock.request).toHaveBeenCalledExactlyOnceWith(lockName, { mode: 'exclusive' }, expect.any(Function));

    const replacement = JSON.stringify({ ...JSON.parse(opening), restored: true });
    localStorage.setItem(key, replacement);
    await lock.release();
    expect(localStorage.getItem(key)).toBe(replacement);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('This dynasty changed in another tab');
    expect(random).not.toHaveBeenCalled();
    expect(settlePendingSaves()).toBe(true);
  });
});
