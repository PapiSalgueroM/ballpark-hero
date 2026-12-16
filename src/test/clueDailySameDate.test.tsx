import './dailyReload/mocks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { readArcadeRun, writeArcadeRun } from '@/lib/arcadeRecord';
import f1Constructor from './dailyReload/f1-constructor.driver';
import f1Driver from './dailyReload/f1-driver.driver';
import nascarDriver from './dailyReload/guess-nascar-driver.driver';
import nflTeam from './dailyReload/guess-nfl-team.driver';
import tennisPlayer from './dailyReload/guess-tennis-player.driver';
import { button, click, findButton } from './dailyReload/harness';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

const date = '2026-12-12';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(date + 'T15:00:00Z'));
  localStorage.clear();
  resetMocks();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it.each([
  { driver: f1Driver, notified: true, score: 800 },
  { driver: f1Constructor, notified: false, score: 800 },
  { driver: nflTeam, notified: false, score: 1200 },
  { driver: nascarDriver, notified: true, score: 800 },
  { driver: tennisPlayer, notified: true, score: 1000 },
  { driver: f1Driver, notified: false, score: 800 },
])('$driver.slug keeps the finished daily across tabs (notification $notified)', async ({ driver, notified, score }) => {
  const key = driver.keyPrefix + date;
  const stale = await driver.mount();
  await driver.enterDaily(stale);
  const previous = localStorage.getItem(key);
  expect(JSON.parse(previous ?? 'null')).toMatchObject({ date, gameStatus: 'playing', revealedClues: 1 });

  const winner = await driver.mount();
  await driver.enterDaily(winner);
  await driver.finish(winner);
  const fingerprint = driver.fingerprint(winner);
  const accepted = localStorage.getItem(key);
  expect(JSON.parse(accepted ?? 'null')).toMatchObject({ date, gameStatus: 'won', score });
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  winner.unmount();

  const writes = vi.spyOn(Storage.prototype, 'setItem');
  if (notified) {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', {
        key, oldValue: previous, newValue: accepted, storageArea: localStorage,
      }));
    });
  }
  const nextClue = findButton(stale.container, /^💡 Hint|^Skip to next clue$/);
  if (nextClue) await click(nextClue);
  expect(localStorage.getItem(key)).toBe(accepted);
  expect(driver.status(stale)).toBe('finished');
  expect(driver.fingerprint(stale)).toBe(fingerprint);
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  expect(writes.mock.calls.filter(([address]) => address === key)).toEqual([]);
});

it('takes the newer unfinished F1 board before allowing another hint', async () => {
  const key = f1Driver.keyPrefix + date;
  const stale = await f1Driver.mount();
  await f1Driver.enterDaily(stale);
  const newer = await f1Driver.mount();
  await f1Driver.enterDaily(newer);
  await click(button(newer.container, /^💡 Hint/));
  await click(button(newer.container, /^💡 Hint/));
  const accepted = localStorage.getItem(key);
  expect(JSON.parse(accepted ?? 'null')).toMatchObject({ date, revealedClues: 3, gameStatus: 'playing' });
  newer.unmount();

  await click(button(stale.container, /^💡 Hint/));
  expect(localStorage.getItem(key)).toBe(accepted);
  expect(button(stale.container, /^💡 Hint/)).toHaveTextContent('400 pts next');
  await click(button(stale.container, /^💡 Hint/));
  expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toMatchObject({ date, revealedClues: 4, gameStatus: 'playing' });
  expect(recordCompletion).not.toHaveBeenCalled();
});

it('permits a same-date Arcade capture with a higher score', () => {
  writeArcadeRun('buzzer-beater', date, 'made', { score: 397, count: 4 });
  writeArcadeRun('buzzer-beater', date, 'made', { score: 715, count: 7 });
  expect(readArcadeRun('buzzer-beater', date, 'made', 10)).toEqual({ score: 715, count: 7 });
  expect(JSON.parse(localStorage.getItem('buzzer-beater-daily-' + date) ?? 'null')).toEqual({
    v: 1, date, score: 715, made: 7,
  });
});
