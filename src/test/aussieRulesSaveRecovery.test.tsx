import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAussieRulesManager } from '@/hooks/useAussieRulesManager';
import { consumeRestoredFinish } from '@/lib/restoredFinish';
import { useAussieRulesLeague } from '@/hooks/useAussieRulesLeague';
import { createLeague, LEGACY_SAVE_KEY, readLeagueSave, SAVE_KEY } from '@/lib/aussieRulesLeague';
import { backupKeysOf, routeSaveEntry } from '@/lib/brokenSaveRecovery';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
const entry = routeSaveEntry('/aussie-rules-manager')!;
const originals = () => backupKeysOf(entry, localStorage).map(key => localStorage.getItem(key));
const saved = () => localStorage.getItem(SAVE_KEY);
const legacy = JSON.stringify({ version: 1, seed: 123, clubId: 'club-0', actions: [] });
const damaged = '{ "version": 2, "unfinished": ';
const start = () => renderHook(() => useAussieRulesLeague()).result;
const isCopy = (key: string) => key.startsWith(SAVE_KEY + '.broken-');
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(SAVE_KEY, damaged);
  localStorage.setItem(LEGACY_SAVE_KEY, legacy);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it.each([damaged, '', JSON.stringify({ version: 9, future: true })])('keeps exact unreadable bytes, including a newer format, before a new club starts (%s)', raw => {
  localStorage.setItem(SAVE_KEY, raw);
  const game = start();
  expect(game.current.storageNotice).toMatch(/could not be read/);
  expect(originals()).toEqual([]);
  act(() => { expect(game.current.start(42, 'club-01')).toBe(true); });
  expect(originals()).toEqual([raw]);
  expect(readLeagueSave(saved())).toEqual(game.current.state);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull();
  act(() => { game.current.dispatch({ type: 'prepare', choice: 'train' }); });
  expect(originals()).toEqual([raw]);
});

it('runs locally with refused backup, keeps both saves and backs up before persisting a later action', () => {
  const game = start();
  const write = Storage.prototype.setItem;
  const block = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (isCopy(key)) throw Error('full');
    write.call(this, key, value);
  });
  act(() => { expect(game.current.start(42, 'club-01')).toBe(true); });
  expect(game.current.storageNotice).toMatch(/could not save/);
  act(() => { game.current.dispatch({ type: 'prepare', choice: 'rest' }); });
  expect(game.current.state?.phase).toBe('quarter');
  expect(saved()).toBe(damaged);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
  block.mockRestore();
  act(() => { game.current.dispatch({ type: 'playMatch', tactic: 'direct' }); });
  expect(game.current.state?.phase).toBe('report');
  expect(readLeagueSave(saved())).toEqual(game.current.state);
  expect(originals()).toEqual([damaged]);
  expect(game.current.storageNotice).toBeNull();
});

it('does not clear an unreadable save when a temporary replacement is abandoned', () => {
  const game = start();
  const write = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (!isCopy(key)) write.call(this, key, value);
  });
  act(() => { game.current.start(42, 'club-01'); });
  act(() => { game.current.reset(); });
  expect(game.current.state).toBeNull();
  expect(saved()).toBe(damaged);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
});

it('adopts the other tab if it fixes the career while its original is copied', () => {
  const game = start();
  const newer = createLeague(9, 'club-09', 'afl2026')!;
  const write = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    write.call(this, key, value);
    if (isCopy(key)) write.call(this, SAVE_KEY, JSON.stringify(newer));
  });
  act(() => { expect(game.current.start(42, 'club-01')).toBe(false); });
  expect(game.current.state).toEqual(newer);
  expect(saved()).toBe(JSON.stringify(newer));
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
  expect(originals()).toEqual([damaged]);
});

it('reuses a verified copy when the previous active write was refused silently', () => {
  const game = start();
  const write = Storage.prototype.setItem;
  const block = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== SAVE_KEY) write.call(this, key, value);
  });
  act(() => { game.current.start(42, 'club-01'); });
  expect(game.current.storageNotice).toMatch(/could not save/);
  expect(saved()).toBe(damaged);
  expect(originals()).toEqual([damaged]);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
  block.mockRestore();
  act(() => { game.current.dispatch({ type: 'prepare', choice: 'rest' }); });
  expect(originals()).toEqual([damaged]);
  expect(readLeagueSave(saved())).toEqual(game.current.state);
});

it.each([damaged, JSON.stringify({ version: 1, seed: 77, clubId: 'club-2', actions: [] })])('retains an unreadable or independently changed older season (%s)', raw => {
  localStorage.removeItem(SAVE_KEY);
  const game = start();
  localStorage.setItem(LEGACY_SAVE_KEY, raw);
  act(() => { game.current.start(44, 'club-01'); });
  expect(readLeagueSave(saved())).toEqual(game.current.state);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(raw);
});

it('a ten-round tab can neither undo the other tab’s quarter nor reset a newer season', () => {
  localStorage.removeItem(SAVE_KEY);
  const older = renderHook(useAussieRulesManager).result;
  const newer = renderHook(useAussieRulesManager).result;
  act(() => { newer.current.dispatch({ type: 'prepare', choice: 'train' }); });
  act(() => { expect(older.current.dispatch({ type: 'prepare', choice: 'rest' })).toBe(false); });
  expect(older.current.state).toEqual(newer.current.state);
  act(() => { newer.current.dispatch({ type: 'play', tactic: 'direct' }); });
  const bytes = localStorage.getItem(LEGACY_SAVE_KEY);
  act(() => { expect(older.current.reset()).toBe(false); });
  expect(older.current.state?.phase).toBe('break');
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(bytes);
  expect(older.current.storageNotice).toMatch(/another tab/i);
});

it('does not resurrect the old ten-round file after the full league starts', () => {
  localStorage.removeItem(SAVE_KEY);
  const stale = renderHook(useAussieRulesManager).result;
  const game = start();
  act(() => { game.current.start(45, 'club-05'); });
  const bytes = saved();
  act(() => { expect(stale.current.dispatch({ type: 'prepare', choice: 'train' })).toBe(false); });
  expect(stale.current.state).toBeNull();
  expect(stale.current.storageNotice).toMatch(/cleared/);
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull();
  expect(saved()).toBe(bytes);
});

it('marks an adopted ten-round finish as restored exactly once', () => {
  localStorage.removeItem(SAVE_KEY);
  const stale = renderHook(useAussieRulesManager).result;
  const actions = Array.from({ length: 10 }, () => [
    { type: 'prepare', choice: 'train' },
    ...Array.from({ length: 4 }, (_, q) => [{ type: 'play', tactic: 'direct' }, { type: 'next' }]).flat(),
  ]).flat();
  const finished = JSON.stringify({ ...JSON.parse(legacy), actions });
  localStorage.setItem(LEGACY_SAVE_KEY, finished);
  act(() => { expect(stale.current.reset()).toBe(false); });
  expect(stale.current.state?.phase).toBe('complete');
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(finished);
  expect(consumeRestoredFinish('aussie-rules-manager')).toBe(true);
  expect(consumeRestoredFinish('aussie-rules-manager')).toBe(false);
});
