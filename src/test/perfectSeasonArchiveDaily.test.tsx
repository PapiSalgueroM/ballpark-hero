import './dailyReload/mocks';
import { act, cleanup, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDailyDateET, loadDailyAttempt, makeDailyPicker, simulateSeason, teamOverall } from '@/lib/perfectSeason';
import { MLB_GAMES, MLB_SLOTS } from '@/lib/perfectSeasonMlb';
import { NHL_GAMES, NHL_SLOTS } from '@/lib/perfectSeasonNhl';
import PerfectSeasonMlb from '@/pages/PerfectSeasonMlb';
import PerfectSeasonNhl from '@/pages/PerfectSeasonNhl';
import { click, mountPage, type MountedPage } from './dailyReload/harness';
import { recordCompletion, resetMocks } from './dailyReload/mocks';
import { nhlDailyDraftKey } from '@/lib/nhlPerfectSeasonDraft';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/lib/perfectSeasonMlb', async original => {
  const real = await original<typeof import('@/lib/perfectSeasonMlb')>();
  return {
    ...real,
    fetchTeamSeasonIndex: async () => [{ yearid: 2001, teamid: 'FXR', name: 'Fixture Club', w: 82, l: 80 }],
    fetchSquad: async () => fixtureSquad(real.MLB_SLOTS),
  };
});

vi.mock('@/lib/perfectSeasonNhl', async original => {
  const real = await original<typeof import('@/lib/perfectSeasonNhl')>();
  return {
    ...real,
    fetchTeamEraIndex: async () => [{ abbr: 'FXR', teamName: 'Fixture Club', draftMatch: 'Fixture', eraStart: 2000, eraEnd: 2009, eraLabel: '2000s' }],
    fetchSquad: async () => ({ ...fixtureSquad(real.NHL_SLOTS), squadId: 'FXR-2000', teamName: 'Fixture Club (2000s)', year: 2000 }),
  };
});

function fixtureSquad(slots: typeof MLB_SLOTS) {
  const players = slots.map(({ key }) => ({
    playerId: key, name: `Fixture ${key}`, rating: 85, eligible: [key], detail: 'Archive fixture',
  }));
  const reserve = { ...players[players.length - 1], playerId: 'reserve', name: 'Fixture Reserve', rating: 50 };
  return { squadId: 'fixture', teamName: 'Fixture Club', year: 2001, players: [...players, reserve] };
}

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const dailyMode = /^Daily Everyone gets the same wheel/;
const beforeMidnight = new Date('2026-11-13T04:59:59Z');
const afterMidnight = new Date('2026-11-13T05:00:01Z');

beforeEach(() => {
  localStorage.clear();
  resetMocks();
  vi.useFakeTimers();
  vi.setSystemTime(beforeMidnight);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

describe.each([
  { sport: 'nhl', Page: PerfectSeasonNhl, slots: NHL_SLOTS, games: NHL_GAMES },
  { sport: 'mlb', Page: PerfectSeasonMlb, slots: MLB_SLOTS, games: MLB_GAMES },
])('$sport Perfect Season', ({ sport, Page, slots, games }) => {
  const path = `/perfect-season-${sport}`;
  const mount = () => mountPage(<Page />, path);
  const players = fixtureSquad(slots).players.slice(0, -1);
  const lastPlayer = players[players.length - 1];

  async function chooseMode(page: MountedPage, mode: 'Daily' | 'Classic' = 'Daily') {
    const board = within(page.container);
    await click(board.getByRole('button', { name: mode === 'Daily' ? dailyMode : /^Classic Ratings visible/ }));
    await tick(10);
    return board;
  }

  async function reachLastPick(board: ReturnType<typeof within>) {
    for (const [i, player] of players.entries()) {
      await click(board.getByRole('button', { name: i ? 'Next spin' : 'Spin the wheel' }));
      await tick(1);
      if (player !== lastPlayer) await pick(board, player.name);
    }
  }

  async function pick(board: ReturnType<typeof within>, name: string) {
    await click(board.getByRole('button', { name: new RegExp(`${name}(?:\\s|$)`) }));
  }

  it('saves the exact mounted-date run before the reveal and keeps it on reload', async () => {
    const page = mount();
    const date = getDailyDateET();
    vi.setSystemTime(afterMidnight);
    const board = await chooseMode(page);
    await reachLastPick(board);
    await pick(board, lastPlayer.name);
    expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();

    const picker = makeDailyPicker(sport, date);
    for (const slot of slots) picker(1);
    const overall = teamOverall(slots, Object.fromEntries(players.map(p => [p.playerId, p])));
    const expected = simulateSeason(overall, games, picker(2 ** 31));
    const key = `${path.slice(1)}-daily-${date}`;
    const stored = localStorage.getItem(key);
    expect(loadDailyAttempt(sport, date)).toMatchObject({ date, sim: expected, spins: slots.length });
    expect(loadDailyAttempt(sport, getDailyDateET())).toBeNull();
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith(path, expected.wins, 'Tester');
    page.unmount();

    vi.setSystemTime(beforeMidnight);
    const reload = await chooseMode(mount());
    expect(reload.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
    expect(localStorage.getItem(key)).toBe(stored);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('preserves the first result and records one completion when a stale tab finishes later', async () => {
    const first = await chooseMode(mount());
    const second = await chooseMode(mount());
    await reachLastPick(first);
    if (sport === 'mlb') await reachLastPick(second);
    const key = `${path.slice(1)}-daily-${getDailyDateET()}`;
    const bestKey = `${path.slice(1)}-best`;

    await pick(first, 'Fixture Reserve');
    await click(first.getByRole('button', { name: 'Skip to result' }));
    await tick(1);
    const stored = localStorage.getItem(key);
    const best = localStorage.getItem(bestKey);
    expect(stored).not.toBeNull();
    expect(best).not.toBeNull();

    if (sport === 'mlb') await pick(second, lastPlayer.name);
    else await click(second.getByRole('button', { name: 'Spin the wheel' }));
    await tick(games * 30 + 100);
    expect(localStorage.getItem(key)).toBe(stored);
    expect(localStorage.getItem(bestKey)).toBe(best);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(second.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
  });

  if (sport === 'mlb') {
    it('keeps a Daily final on quota and silent-write refusal, then accepts the exact retry once', async () => {
      const key = 'perfect-season-mlb-daily-' + getDailyDateET();
      const bestKey = 'perfect-season-mlb-best';
      const page = mount();
      const board = await chooseMode(page);
      await reachLastPick(board);
      const set = Storage.prototype.setItem;
      const writes: string[] = [];
      let storage: 'quota' | 'ignore' | 'write' = 'quota';
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
        if (name === key) {
          writes.push(raw);
          if (storage === 'quota') throw new DOMException('Daily quota control', 'QuotaExceededError');
          if (storage === 'ignore') return;
        }
        set.call(this, name, raw);
      });

      await pick(board, lastPlayer.name);
      expect(writes).toHaveLength(1);
      expect(localStorage.getItem(key)).toBeNull();
      expect(localStorage.getItem(bestKey)).toBeNull();
      expect(recordCompletion).not.toHaveBeenCalled();
      expect(board.queryByRole('button', { name: 'Skip to result' })).toBeNull();

      storage = 'ignore';
      await click(board.getByRole('button', { name: 'Retry save' }));
      expect(writes).toEqual([writes[0], writes[0]]);
      expect(localStorage.getItem(key)).toBeNull();
      expect(recordCompletion).not.toHaveBeenCalled();

      storage = 'write';
      await click(board.getByRole('button', { name: 'Retry save' }));
      expect(writes).toEqual([writes[0], writes[0], writes[0]]);
      expect(localStorage.getItem(key)).toBe(writes[0]);
      expect(localStorage.getItem(bestKey)).toBeTruthy();
      expect(recordCompletion).toHaveBeenCalledExactlyOnceWith(path, JSON.parse(writes[0]).sim.wins, 'Tester');
      expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();
      page.unmount();
      const reopened = await chooseMode(mount());
      expect(reopened.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
      expect(recordCompletion).toHaveBeenCalledTimes(1);
    });

    it('reopens an earlier v1 Daily result from before receipt IDs', async () => {
      const date = getDailyDateET();
      const key = 'perfect-season-mlb-daily-' + date;
      const older = JSON.stringify({ v: 1, date, sim: simulateSeason(76, games, 19), overall: 76, spins: slots.length, teamNames: [] }, null, 2);
      localStorage.setItem(key, older);
      const board = await chooseMode(mount());
      expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
      expect(board.getByText(/Team overall 76 · drafted/)).toBeVisible();
      expect(localStorage.getItem(key)).toBe(older);
      expect(recordCompletion).not.toHaveBeenCalled();
    });

    it('opens an identical Daily result accepted by a peer after an MLB final was refused', async () => {
      const date = getDailyDateET();
      const key = 'perfect-season-mlb-daily-' + date;
      const board = await chooseMode(mount());
      await reachLastPick(board);
      const set = Storage.prototype.setItem;
      const ignored = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
        if (name !== key) set.call(this, name, raw);
      });
      await pick(board, lastPlayer.name);
      expect(localStorage.getItem(key)).toBeNull();
      expect(recordCompletion).not.toHaveBeenCalled();
      const missed = ignored.mock.calls.find(([name]) => name === key)?.[1];
      expect(missed).toBeDefined();
      const proposal = JSON.parse(missed!);
      expect(proposal.receiptId).toMatch(/^[0-9a-f-]{36}$/);
      const peer = JSON.stringify({ ...proposal, receiptId: '27ee01cc-f3da-4086-b36e-518c1d65c998' });
      expect(peer).not.toBe(missed);
      set.call(localStorage, key, peer);
      const writes = ignored.mock.calls.filter(([name]) => name === key).length;

      await click(board.getByRole('button', { name: 'Retry save' }));
      expect(ignored.mock.calls.filter(([name]) => name === key)).toHaveLength(writes);
      expect(localStorage.getItem(key)).toBe(peer);
      expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
      expect(board.getByText(new RegExp("Team overall " + proposal.overall + " · drafted"))).toBeVisible();
      expect(recordCompletion).not.toHaveBeenCalled();
    });
  }

  it('keeps Classic result timing and does not create a Daily lock', async () => {
    const board = await chooseMode(mount(), 'Classic');
    await reachLastPick(board);
    await pick(board, lastPlayer.name);
    expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();
    expect(recordCompletion).not.toHaveBeenCalled();
    await tick(games * 30 + 100);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(loadDailyAttempt(sport, getDailyDateET())).toBeNull();
  });
});

it('NHL resumes the exact Daily lineup, spent reroll and next random draw before scoring once', async () => {
  const path = '/perfect-season-nhl';
  const mount = () => mountPage(<PerfectSeasonNhl />, path);
  const open = async (page: MountedPage) => {
    const board = within(page.container);
    await click(board.getByRole('button', { name: dailyMode }));
    await tick(10);
    return board;
  };
  const date = getDailyDateET();
  let page = mount();
  let board = await open(page);
  await click(board.getByRole('button', { name: 'Spin the wheel' }));
  await click(board.getByRole('button', { name: 'Reroll (2 left)' }));
  await click(board.getByRole('button', { name: /Fixture C\b/ }));
  await click(board.getByRole('button', { name: 'Next spin' }));
  expect(board.getByRole('button', { name: 'Reroll (1 left)' })).toBeVisible();
  page.unmount();

  page = mount(); board = await open(page);
  expect(within(board.getByRole('complementary')).queryByText('Fixture C')).toBeVisible();
  expect(board.getByRole('button', { name: 'Reroll (1 left)' })).toBeVisible();
  expect(recordCompletion).not.toHaveBeenCalled();
  for (const [index, { key }] of NHL_SLOTS.slice(1).entries()) {
    if (index > 0) await click(board.getByRole('button', { name: 'Next spin' }));
    await click(board.getByRole('button', { name: new RegExp(`Fixture ${key}\\b`) }));
  }
  const players = fixtureSquad(NHL_SLOTS).players.slice(0, NHL_SLOTS.length);
  const overall = teamOverall(NHL_SLOTS, Object.fromEntries(players.map(p => [p.playerId, p])));
  const picker = makeDailyPicker('nhl', date);
  for (let i = 0; i < 7; i++) picker(1);
  const expected = simulateSeason(overall, NHL_GAMES, picker(2 ** 31));
  expect(loadDailyAttempt('nhl', date)).toMatchObject({ date, sim: expected, spins: 7 });
  expect(recordCompletion).toHaveBeenCalledExactlyOnceWith(path, expected.wins, 'Tester');
  page.unmount();
  board = await open(mount());
  expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});

it('NHL rejects mismatched Daily wheel bytes and always prefers a finished attempt', async () => {
  const path = '/perfect-season-nhl', date = getDailyDateET(), key = nhlDailyDraftKey(date);
  const open = async () => {
    const board = within(mountPage(<PerfectSeasonNhl />, path).container);
    await click(board.getByRole('button', { name: dailyMode }));
    await tick(2);
    return board;
  };
  const bytes = JSON.stringify({ v: 1, wheel: 'A different wheel' });
  localStorage.setItem(key, bytes);
  let board = await open();
  expect(board.getByText(/Couldn't reopen the saved Daily draft/)).toBeVisible();
  expect(board.queryByRole('button', { name: 'Spin the wheel' })).toBeNull();
  expect(localStorage.getItem(key)).toBe(bytes);
  expect(recordCompletion).not.toHaveBeenCalled();
  cleanup();
  const finalKey = `perfect-season-nhl-daily-${date}`;
  const final = JSON.stringify({ v: 1, date, sim: simulateSeason(70, NHL_GAMES, 42), overall: 70, spins: 6, teamNames: [] });
  localStorage.setItem(finalKey, final);
  board = await open();
  expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
  expect(localStorage.getItem(finalKey)).toBe(final);
  expect(recordCompletion).not.toHaveBeenCalled();
});

async function prepareNhlTerminalPick() {
  const path = '/perfect-season-nhl', date = getDailyDateET();
  const board = within(mountPage(<PerfectSeasonNhl />, path).container);
  await click(board.getByRole('button', { name: dailyMode }));
  await tick(2);
  const choose = (slot: string) => click(board.getByRole('button', { name: new RegExp(`Fixture ${slot}\\b`) }));
  for (const [i, { key }] of NHL_SLOTS.entries()) {
    await click(board.getByRole('button', { name: i ? 'Next spin' : 'Spin the wheel' }));
    if (i + 1 < NHL_SLOTS.length) await choose(key);
  }
  return { board, date, draftKey: nhlDailyDraftKey(date), finalKey: `perfect-season-nhl-daily-${date}`,
    lastPick: () => choose(NHL_SLOTS[NHL_SLOTS.length - 1].key) };
}

it('NHL keeps the exact finished draft through denied and ignored terminal writes, then retries the same result once', async () => {
  const { board, date, draftKey, finalKey, lastPick } = await prepareNhlTerminalPick();
  const attempts: string[] = [];
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === finalKey) {
      attempts.push(value);
      if (attempts.length === 1) throw new DOMException('Terminal fixture', 'QuotaExceededError');
      if (attempts.length === 2) return;
    }
    set.call(this, key, value);
  });
  await lastPick();
  expect(loadDailyAttempt('nhl', date)).toBeNull();
  const finishedDraft = localStorage.getItem(draftKey);
  expect(Object.values(JSON.parse(finishedDraft!).picks).filter(Boolean)).toHaveLength(NHL_SLOTS.length);
  expect(recordCompletion).not.toHaveBeenCalled();
  expect(board.queryByRole('button', { name: 'Skip to result' })).toBeNull();
  await click(board.getByRole('button', { name: 'Retry save' }));
  expect(loadDailyAttempt('nhl', date)).toBeNull();
  expect(localStorage.getItem(draftKey)).toBe(finishedDraft);
  expect(recordCompletion).not.toHaveBeenCalled();
  await click(board.getByRole('button', { name: 'Retry save' }));
  expect(attempts).toHaveLength(3);
  expect(attempts).toEqual(Array(3).fill(localStorage.getItem(finalKey)));
  expect(localStorage.getItem(draftKey)).toBeNull();
  expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});

it('NHL resumes the same terminal simulation from its saved full draft after reload', async () => {
  const { draftKey, finalKey, lastPick } = await prepareNhlTerminalPick();
  const set = Storage.prototype.setItem;
  let intended: string | undefined;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === finalKey) { intended = value; return; }
    set.call(this, key, value);
  });
  await lastPick();
  expect(localStorage.getItem(draftKey)).not.toBeNull();
  expect(localStorage.getItem(finalKey)).toBeNull();
  expect(recordCompletion).not.toHaveBeenCalled();
  cleanup();
  refusal.mockRestore();
  const reopened = within(mountPage(<PerfectSeasonNhl />, '/perfect-season-nhl').container);
  await click(reopened.getByRole('button', { name: dailyMode }));
  await tick(2);
  expect(reopened.getByRole('button', { name: 'Skip to result' })).toBeVisible();
  const { receiptId, ...result } = JSON.parse(localStorage.getItem(finalKey)!);
  const { receiptId: refusedId, ...refusedResult } = JSON.parse(intended!);
  expect(result).toEqual(refusedResult);
  expect(receiptId).not.toBe(refusedId);
  expect(localStorage.getItem(draftKey)).toBeNull();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});

it('NHL adopts a different result read back on the same date without clearing its draft or earning credit', async () => {
  const { board, date, draftKey, finalKey, lastPick } = await prepareNhlTerminalPick();
  const peer = JSON.stringify({ v: 1, date, sim: simulateSeason(71, NHL_GAMES, 42), overall: 71, spins: 6, teamNames: [] });
  const attempts: string[] = [];
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === finalKey) {
      attempts.push(value);
      set.call(this, key, peer);
      return;
    }
    set.call(this, key, value);
  });
  await lastPick();
  const finishedDraft = localStorage.getItem(draftKey);
  expect(attempts).toHaveLength(1);
  expect(JSON.parse(attempts[0]).sim).not.toEqual(JSON.parse(peer).sim);
  expect(localStorage.getItem(finalKey)).toBe(peer);
  expect(finishedDraft).not.toBeNull();
  expect(recordCompletion).not.toHaveBeenCalled();
  expect(board.queryByRole('button', { name: 'Skip to result' })).toBeNull();
  await click(board.getByRole('button', { name: 'Retry save' }));
  expect(board.getByRole('heading', { name: "Today's daily is done" })).toBeVisible();
  expect(board.getByText(/Team overall 71 · drafted/)).toBeVisible();
  expect(attempts).toHaveLength(1);
  expect(localStorage.getItem(finalKey)).toBe(peer);
  expect(localStorage.getItem(draftKey)).toBe(finishedDraft);
  expect(localStorage.getItem('perfect-season-nhl-best')).toBeNull();
  expect(recordCompletion).not.toHaveBeenCalled();
});

it('NHL keeps a newer draft written before its own final result was confirmed', async () => {
  const { board, draftKey, finalKey, lastPick } = await prepareNhlTerminalPick();
  let newerDraft: string | undefined;
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === finalKey) {
      const draft = JSON.parse(this.getItem(draftKey)!);
      const reserve = fixtureSquad(NHL_SLOTS).players.at(-1)!;
      draft.picks[NHL_SLOTS[NHL_SLOTS.length - 1].key] = reserve;
      newerDraft = JSON.stringify(draft);
      set.call(this, draftKey, newerDraft);
    }
    set.call(this, key, value);
  });
  await lastPick();
  expect(board.getByRole('button', { name: 'Skip to result' })).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(finalKey)).not.toBeNull();
  expect(newerDraft).toBeDefined();
  expect(localStorage.getItem(draftKey)).toBe(newerDraft);
});

it('NHL holds the same Daily reroll for a reload check and keeps an accepted peer draft', async () => {
  const path = '/perfect-season-nhl', date = getDailyDateET(), draftKey = nhlDailyDraftKey(date);
  let page = mountPage(<PerfectSeasonNhl />, path);
  let board = within(page.container);
  await click(board.getByRole('button', { name: dailyMode }));
  await tick(2);
  await click(board.getByRole('button', { name: 'Spin the wheel' }));
  const previous = localStorage.getItem(draftKey);
  expect(previous).not.toBeNull();

  const set = Storage.prototype.setItem;
  const ignored = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== draftKey) set.call(this, key, value);
  });
  await click(board.getByRole('button', { name: 'Reroll (2 left)' }));
  expect(localStorage.getItem(draftKey)).toBe(previous);
  const prepared = ignored.mock.calls.find(([key]) => key === draftKey)?.[1];
  expect(JSON.parse(prepared ?? '').rerolls).toBe(1);
  expect(board.getByRole('button', { name: 'Retry save' })).toBeVisible();
  expect(hasPendingSaves()).toBe(true);
  act(() => { expect(settlePendingSaves()).toBe(false); });
  expect(ignored.mock.calls.filter(([key]) => key === draftKey)).toEqual([[draftKey, prepared], [draftKey, prepared]]);
  expect(localStorage.getItem(draftKey)).toBe(previous);
  ignored.mockRestore();

  await click(board.getByRole('button', { name: 'Retry save' }));
  expect(localStorage.getItem(draftKey)).toBe(prepared);
  expect(recordCompletion).not.toHaveBeenCalled();
  page.unmount();
  page = mountPage(<PerfectSeasonNhl />, path);
  board = within(page.container);
  await click(board.getByRole('button', { name: dailyMode }));
  await tick(2);
  expect(board.getByRole('button', { name: 'Reroll (1 left)' })).toBeVisible();
  expect(localStorage.getItem(draftKey)).toBe(prepared);
  expect(hasPendingSaves()).toBe(false);

  const secondRefusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== draftKey) set.call(this, key, value);
  });
  await click(board.getByRole('button', { name: 'Reroll (1 left)' }));
  expect(hasPendingSaves()).toBe(true);
  const newer = JSON.parse(prepared!);
  const slot = NHL_SLOTS[0].key;
  newer.picks[slot] = newer.squad.players.find((player: { eligible: string[] }) => player.eligible.includes(slot));
  newer.squad = null;
  const peer = JSON.stringify(newer);
  expect(peer).not.toBe(prepared);
  set.call(localStorage, draftKey, peer);
  act(() => { expect(settlePendingSaves()).toBe(true); });
  expect(secondRefusal.mock.calls.filter(([key]) => key === draftKey)).toHaveLength(1);
  expect(localStorage.getItem(draftKey)).toBe(peer);
  expect(within(board.getByRole('complementary')).getByText(newer.picks[slot].name)).toBeVisible();
  expect(hasPendingSaves()).toBe(false);
  expect(recordCompletion).not.toHaveBeenCalled();
});
