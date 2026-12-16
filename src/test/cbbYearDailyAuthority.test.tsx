import './dailyReload/mocks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { getDailyGuessTheYearPuzzle } from '@/data/guessTheYearPuzzles';
import cbb from './dailyReload/guess-cbb-team.driver';
import year from './dailyReload/guess-the-year.driver';
import { button, click, typeInto } from './dailyReload/harness';
import { recordCompletion, resetMocks, setTableFixture } from './dailyReload/mocks';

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
  { driver: cbb, action: 'give-up', score: 1000 },
  { driver: cbb, action: 'guess', score: 1000 },
  { driver: year, action: 'reveal', score: 800 },
  { driver: year, action: 'notification', score: 800 },
])('$driver.slug preserves the accepted Daily after a stale $action', async ({ driver, action, score }) => {
  const ranking = vi.fn();
  setTableFixture('cbb_scores', calls => {
    if (calls.includes('insert')) ranking();
    return [];
  });
  const key = driver.keyPrefix + date;
  const stale = await driver.mount();
  await driver.enterDaily(stale);
  const before = localStorage.getItem(key);
  const answer = getDailyGuessTheYearPuzzle().year;
  const checkpoint = driver === cbb ? { puzzle: { id: 'fixture-campus-5' } } : { year: answer };
  expect(JSON.parse(before ?? 'null')).toMatchObject({ ...checkpoint, v: 1, date, gameStatus: 'playing', revealedClues: 1 });

  const winner = await driver.mount();
  await driver.enterDaily(winner);
  await driver.finish(winner);
  expect(driver.status(winner)).toBe('finished');
  const outcome = driver.fingerprint(winner);
  const accepted = localStorage.getItem(key);
  expect(JSON.parse(accepted ?? 'null')).toMatchObject({
    ...checkpoint, date, gameStatus: 'won', score,
    guesses: driver === cbb ? ['Fixture Campus 5'] : [answer === 2000 ? 2001 : 2000, answer],
  });
  const posts = driver === cbb ? 1 : 0;
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  expect(ranking).toHaveBeenCalledTimes(posts);
  winner.unmount();

  const writes = vi.spyOn(Storage.prototype, 'setItem');
  if (action === 'give-up') await click(button(stale.container, /Give Up/));
  if (action === 'reveal') await click(button(stale.container, /^Reveal next clue/));
  if (action === 'guess') {
    const input = stale.container.querySelector('input[aria-label="Search college basketball programs"]');
    expect(input).not.toBeNull();
    await typeInto(input!, 'Fixture Campus 5');
    await click(button(stale.container, /Fixture Campus 5$/));
  }
  if (action === 'notification') {
    act(() => { window.dispatchEvent(new StorageEvent('storage', {
      key, oldValue: before, newValue: accepted, storageArea: localStorage,
    })); });
  }

  expect(ranking).toHaveBeenCalledTimes(posts);
  expect(localStorage.getItem(key)).toBe(accepted);
  expect(driver.status(stale)).toBe('finished');
  expect(driver.fingerprint(stale)).toBe(outcome);
  expect(stale.container.querySelector('[data-cbb-program-feedback]')).toBeNull();
  expect(writes.mock.calls.filter(([address]) => address === key)).toEqual([]);
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});
