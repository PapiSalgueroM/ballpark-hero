import './dailyReload/mocks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { getDailyF1ConstructorPuzzle } from '@/data/f1Constructors';
import { getDailyF1Puzzle } from '@/data/f1Drivers';
import { getDailyNflTeamPuzzle } from '@/data/nflTeamPuzzles';
import { getTodayET } from '@/lib/dateUtils';
import f1Constructor from './dailyReload/f1-constructor.driver';
import f1Driver from './dailyReload/f1-driver.driver';
import nascarDriver from './dailyReload/guess-nascar-driver.driver';
import nflTeam from './dailyReload/guess-nfl-team.driver';
import tennisPlayer from './dailyReload/guess-tennis-player.driver';
import { button, click } from './dailyReload/harness';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

const BEFORE_MIDNIGHT = new Date('2026-12-12T04:59:59Z');
const AFTER_MIDNIGHT = new Date('2026-12-12T05:00:01Z');
const EARLIER = '2026-12-11';
const LATER = '2026-12-12';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(BEFORE_MIDNIGHT);
  localStorage.clear();
  resetMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([
  { driver: f1Driver, getPuzzle: getDailyF1Puzzle, score: 800, resultLine: 'Guessed in 2 clues: 800 pts' },
  { driver: f1Constructor, getPuzzle: getDailyF1ConstructorPuzzle, score: 800, resultLine: 'Guessed in 2 clues: 800 pts' },
  { driver: nflTeam, getPuzzle: getDailyNflTeamPuzzle, score: 1200, resultLine: 'You scored 1200 points!' },
])('$driver.slug restores the pinned daily from a lobby held across midnight', async ({ driver, getPuzzle, score, resultLine }) => {
  expect(getTodayET()).toBe(EARLIER);
  const first = await driver.mount();
  await driver.enterDaily(first);
  await driver.finish(first);
  const outcome = driver.fingerprint(first);
  expect(outcome).toContain(resultLine);
  const earlierKey = `${driver.keyPrefix}${EARLIER}`;
  const originalBytes = localStorage.getItem(earlierKey);
  const earlierPuzzle = getPuzzle().id;
  expect(JSON.parse(originalBytes ?? 'null')).toMatchObject({
    v: 1, date: EARLIER, puzzleId: earlierPuzzle, gameStatus: 'won', score,
  });
  first.unmount();

  const sameDay = await driver.mount();
  await driver.enterDaily(sameDay);
  expect(driver.fingerprint(sameDay)).toBe(outcome);
  expect(localStorage.getItem(earlierKey)).toBe(originalBytes);
  sameDay.unmount();

  const heldLobby = await driver.mount();
  vi.setSystemTime(AFTER_MIDNIGHT);
  expect(getTodayET()).toBe(LATER);
  const laterPuzzle = getPuzzle().id;
  expect(laterPuzzle).not.toBe(earlierPuzzle);
  await driver.enterDaily(heldLobby);
  expect(driver.status(heldLobby)).toBe('finished');
  expect(driver.fingerprint(heldLobby)).toBe(outcome);
  expect(localStorage.getItem(earlierKey)).toBe(originalBytes);
  expect(localStorage.getItem(`${driver.keyPrefix}${LATER}`)).toBeNull();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  heldLobby.unmount();

  const fresh = await driver.mount();
  await driver.enterDaily(fresh);
  expect(driver.status(fresh)).toBe('playing');
  expect(JSON.parse(localStorage.getItem(`${driver.keyPrefix}${LATER}`) ?? 'null')).toMatchObject({
    v: 1, date: LATER, puzzleId: laterPuzzle, gameStatus: 'playing', score: 0,
  });
});

it.each([f1Driver, nascarDriver, tennisPlayer])('$slug keeps a later saved daily when an older tab plays', async (driver) => {
  const earlierKey = `${driver.keyPrefix}${EARLIER}`;
  const laterKey = `${driver.keyPrefix}${LATER}`;
  const olderTab = await driver.mount();
  await driver.enterDaily(olderTab);
  expect(driver.status(olderTab)).toBe('playing');
  expect(JSON.parse(localStorage.getItem(earlierKey) ?? 'null')).toMatchObject({
    date: EARLIER, revealedClues: 1,
  });

  vi.setSystemTime(AFTER_MIDNIGHT);
  const newerTab = await driver.mount();
  await driver.enterDaily(newerTab);
  await driver.finish(newerTab);
  const laterOutcome = driver.fingerprint(newerTab);
  const laterBytes = localStorage.getItem(laterKey);
  expect(laterOutcome).toContain('Guessed in');
  expect(JSON.parse(laterBytes ?? 'null')).toMatchObject({ v: 1, date: LATER, gameStatus: 'won' });
  expect(localStorage.getItem(earlierKey)).toBeNull();
  newerTab.unmount();

  await click(button(olderTab.container, /^💡 Hint/));
  expect(JSON.parse(localStorage.getItem(earlierKey) ?? 'null')).toMatchObject({
    date: EARLIER, revealedClues: 2,
  });
  expect(localStorage.getItem(laterKey)).toBe(laterBytes);
  olderTab.unmount();

  const reloaded = await driver.mount();
  await driver.enterDaily(reloaded);
  expect(driver.status(reloaded)).toBe('finished');
  expect(driver.fingerprint(reloaded)).toBe(laterOutcome);
  expect(localStorage.getItem(laterKey)).toBe(laterBytes);
  expect(localStorage.getItem(earlierKey)).toBeNull();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});
