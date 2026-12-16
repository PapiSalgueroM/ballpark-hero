import './dailyReload/mocks';
import { act, cleanup, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dailyStorageKey, getDailyDateET, loadDailyAttempt, makeDailyPicker, teamOverall } from '@/lib/perfectSeason';
import { simulateSeasonFair } from '@/lib/perfectSeasonExpansion';
import { NBA_GAMES, NBA_SLOTS } from '@/lib/perfectSeasonNba';
import { NFL_GAMES, NFL_SLOTS } from '@/lib/perfectSeasonNfl';
import PerfectSeasonNba from '@/pages/PerfectSeasonNba';
import PerfectSeasonNfl from '@/pages/PerfectSeasonNfl';
import { click, mountPage } from './dailyReload/harness';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));

vi.mock('@/lib/perfectSeasonNba', async original => {
  const real = await original<typeof import('@/lib/perfectSeasonNba')>();
  return {
    ...real,
    fetchTeamSeasonIndex: async () => [{ season: '2000-01', team: 'FXR', teamName: 'Fixture Club' }],
    fetchSquad: async () => fixtureSquad(real.NBA_SLOTS),
  };
});

vi.mock('@/lib/perfectSeasonNfl', async original => {
  const real = await original<typeof import('@/lib/perfectSeasonNfl')>();
  return {
    ...real,
    fetchTeamSeasonIndex: async () => [{ year: 2001, abbr: 'FXR', name: 'Fixture Club' }],
    fetchSquad: async () => fixtureSquad(real.NFL_SLOTS),
  };
});

function fixtureSquad(slots: typeof NBA_SLOTS) {
  return {
    squadId: 'fixture-club', year: 2001, teamName: 'Fixture Club',
    players: slots.map(({ key }) => ({ playerId: key, name: `Fixture ${key}`, rating: 85, eligible: [key], detail: 'Generated test stats' })),
  };
}

const beforeMidnight = new Date('2026-11-13T04:59:59Z');
const afterMidnight = new Date('2026-11-13T05:00:01Z');
const tick = (ms = 10) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const daily = /^Daily Everyone gets the same wheel/;

beforeEach(() => {
  localStorage.clear();
  resetMocks();
  vi.useFakeTimers();
  vi.setSystemTime(beforeMidnight);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe.each([
  { sport: 'nba' as const, Page: PerfectSeasonNba, slots: NBA_SLOTS, games: NBA_GAMES },
  { sport: 'nfl' as const, Page: PerfectSeasonNfl, slots: NFL_SLOTS, games: NFL_GAMES },
])('$sport Daily result', ({ sport, Page, slots, games }) => {
  const route = `/perfect-season-${sport}`;
  const bestKey = `perfect-season-${sport}-best`;
  const mount = () => mountPage(<Page />, route);
  const start = async (board: ReturnType<typeof within>) => {
    await click(board.getByRole('button', { name: daily }));
    await tick();
    for (const [index, { key }] of slots.entries()) {
      await click(board.getByRole('button', { name: index === 0 ? 'Spin the wheel' : 'Next spin' }));
      await tick(1600);
      if (index + 1 < slots.length) await choose(board, key);
    }
  };
  const choose = async (board: ReturnType<typeof within>, key = slots[slots.length - 1].key) => {
    await click(board.getByRole('button', { name: new RegExp(`\\bFixture ${key}(?:\\s|$)`) }));
  };

  it('holds the mounted-date result on a denied and an ignored write, then retries those exact bytes', async () => {
    const date = getDailyDateET();
    const key = dailyStorageKey(sport, date);
    const page = mount();
    const board = within(page.container);
    vi.setSystemTime(afterMidnight);
    await start(board);

    const attempted: string[] = [];
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, bytes) {
      if (name === key) {
        attempted.push(bytes);
        if (attempted.length === 1) throw new DOMException('Daily fixture quota', 'QuotaExceededError');
        if (attempted.length === 2) return;
      }
      setItem.call(this, name, bytes);
    });
    await choose(board);
    const expectHeld = () => {
      expect(board.getByRole('alert')).toHaveTextContent('Keep this page open and retry saving it');
      expect(board.queryByRole('button', { name: 'Skip to result' })).toBeNull();
      expect(localStorage.getItem(key)).toBeNull();
      expect(localStorage.getItem(bestKey)).toBeNull();
      expect(recordCompletion).not.toHaveBeenCalled();
    };
    expectHeld();
    await click(board.getByRole('button', { name: 'Retry save' }));
    expectHeld();
    await click(board.getByRole('button', { name: 'Retry save' }));
    expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();
    const stored = localStorage.getItem(key);
    expect(attempted).toHaveLength(3);
    expect(attempted).toEqual([stored, stored, stored]);

    const picks = Object.fromEntries(fixtureSquad(slots).players.map(player => [player.playerId, player]));
    const overall = teamOverall(slots, picks);
    const expectedFor = (value: string) => {
      const picker = makeDailyPicker(sport, value);
      for (const _ of slots) picker(1);
      return simulateSeasonFair(sport, overall, games, picker(2 ** 31));
    };
    const expected = expectedFor(date);
    expect(expectedFor(getDailyDateET())).not.toEqual(expected);
    expect(loadDailyAttempt(sport, date)).toMatchObject({ date, sim: expected, spins: slots.length, receiptId: expect.any(String) });
    expect(loadDailyAttempt(sport, getDailyDateET())).toBeNull();
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith(route, expected.wins, 'Tester');
    expect(localStorage.getItem(bestKey)).not.toBeNull();

    page.unmount();
    vi.setSystemTime(beforeMidnight);
    const reopened = within(mount().container);
    await click(reopened.getByRole('button', { name: daily }));
    expect(reopened.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
    expect(localStorage.getItem(key)).toBe(stored);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  }, 30_000);

  it('keeps the first accepted result when two existing drafts try to finish together', async () => {
    const date = getDailyDateET();
    const key = dailyStorageKey(sport, date);
    const grants: (() => void)[] = [];
    const request = vi.fn((_name: string, _options: LockOptions, mutate: () => unknown) => new Promise<unknown>(resolve => {
      grants.push(() => resolve(mutate()));
    }));
    vi.stubGlobal('navigator', { locks: { request } });
    const first = within(mount().container);
    const second = within(mount().container);
    await start(first);
    await start(second);
    await choose(first);
    await choose(second);
    expect(localStorage.getItem(key)).toBeNull();
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(request.mock.calls.map(([name, options]) => [name, options])).toEqual([
      [`dukb-career-save:${key}`, { mode: 'exclusive' }],
      [`dukb-career-save:${key}`, { mode: 'exclusive' }],
    ]);
    await act(async () => { grants.shift()!(); });
    const accepted = localStorage.getItem(key);
    const best = localStorage.getItem(bestKey);
    expect(accepted).not.toBeNull();
    expect(best).not.toBeNull();
    expect(first.getByRole('button', { name: 'Skip to result' })).toBeVisible();
    await act(async () => { grants.shift()!(); });
    expect(second.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
    expect(localStorage.getItem(key)).toBe(accepted);
    expect(localStorage.getItem(bestKey)).toBe(best);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  }, 30_000);

  it('opens an earlier v1 result and leaves its bytes and credit alone', async () => {
    const date = getDailyDateET();
    const key = dailyStorageKey(sport, date);
    const earlier = JSON.stringify({
      v: 1, date, sim: simulateSeasonFair(sport, 83, games, 14), overall: 83, spins: slots.length, teamNames: ['Fixture Club'],
    });
    localStorage.setItem(key, earlier);
    const board = within(mount().container);
    await click(board.getByRole('button', { name: daily }));
    expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
    expect(localStorage.getItem(key)).toBe(earlier);
    expect(localStorage.getItem(bestKey)).toBeNull();
    expect(recordCompletion).not.toHaveBeenCalled();
  });
});
