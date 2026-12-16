import './dailyReload/mocks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import nation from './dailyReload/guess-the-nation.driver';
import { button, click, typeInto } from './dailyReload/harness';
import { recordCompletion, resetMocks, setTableFixture } from './dailyReload/mocks';

const date = '2026-12-12';
const nationId = 'probe-5';
const nationName = 'Probe Nation Echo';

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

it.each(['hint', 'guess', 'notification'] as const)('keeps the accepted Nation Daily win after %s', async action => {
  const driver = nation;
  const puzzleId = nationId;
  const score = 1100;
  const key = driver.keyPrefix + date;
  const rankPosts = vi.fn();
  setTableFixture('guess_nation_scores', calls => {
    if (calls.includes('insert')) rankPosts();
    return [];
  });
  const stale = await driver.mount();
  await driver.enterDaily(stale);
  const before = localStorage.getItem(key);
  expect(JSON.parse(before ?? 'null')).toMatchObject({ v: 1, date, puzzleId, gameStatus: 'playing', revealedClues: 1 });

  const winner = await driver.mount();
  await driver.enterDaily(winner);
  await driver.finish(winner);
  expect(driver.status(winner)).toBe('finished');
  const outcome = driver.fingerprint(winner);
  const accepted = localStorage.getItem(key);
  expect(JSON.parse(accepted ?? 'null')).toMatchObject({ v: 1, date, puzzleId, gameStatus: 'won', score });
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  expect(rankPosts).toHaveBeenCalledTimes(1);
  winner.unmount();

  const writes = vi.spyOn(Storage.prototype, 'setItem');
  if (action === 'notification') {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', {
        key, oldValue: before, newValue: accepted, storageArea: localStorage,
      }));
    });
  } else if (action === 'hint') {
    await click(button(stale.container, /^💡 Hint/));
  } else {
    const search = stale.container.querySelector('input[aria-label="Search countries"]');
    expect(search).not.toBeNull();
    await typeInto(search!, nationName);
    await click(button(stale.container, /Probe Nation Echo/));
  }

  expect(rankPosts).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(key)).toBe(accepted);
  expect(driver.status(stale)).toBe('finished');
  expect(driver.fingerprint(stale)).toBe(outcome);
  expect(stale.container.querySelector('[data-nation-feedback]')).toBeNull();
  expect(writes.mock.calls.filter(([address]) => address === key)).toEqual([]);
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});

it('can still play Nation Unlimited while its completed Daily stays exact', async () => {
  const driver = nation;
  const key = driver.keyPrefix + date;
  const page = await driver.mount();
  await driver.enterDaily(page);
  await driver.finish(page);
  const accepted = localStorage.getItem(key);
  expect(JSON.parse(accepted ?? 'null')).toMatchObject({ v: 1, date, gameStatus: 'won' });
  page.unmount();

  const unlimited = await driver.mount();
  await click(button(unlimited.container, /Unlimited/));
  await click(button(unlimited.container, /^💡 Hint/));
  expect(driver.status(unlimited)).toBe('playing');
  expect(localStorage.getItem(key)).toBe(accepted);
});
