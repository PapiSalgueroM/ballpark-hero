import './dailyReload/mocks';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNFLCareer } from '@/hooks/useNFLCareer';
import { consumeRestoredFinish } from '@/lib/restoredFinish';
import { settlePendingSaves } from '@/lib/safeStorage';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

const key = 'nfl-career-daily';
const day = '2026-11-14';
const names = ['Patrick Mahomes', 'Tom Brady', 'Peyton Manning'];

beforeEach(() => {
  localStorage.clear();
  resetMocks();
  consumeRestoredFinish('nfl-career');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(day + 'T16:00:00Z'));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const guessesFor = (target: string) => names.filter(name => name !== target).slice(0, 2);

describe('NFL Career Path Daily progress', () => {
  it('charges the same point for a requested clue as a miss and only logs names actually guessed', () => {
    const view = renderHook(useNFLCareer);
    const target = view.result.current.targetPlayer.name;
    const [miss] = guessesFor(target);
    act(() => view.result.current.requestClue());
    expect(view.result.current.clues.at(-1)?.label).toBe('College');
    expect(view.result.current.score).toBe(5);
    expect(view.result.current.guessHistory).toEqual([]);
    const daily = localStorage.getItem(key);
    act(() => view.result.current.switchMode('unlimited'));
    act(() => view.result.current.toggleHard());
    act(() => view.result.current.makeGuess(guessesFor(view.result.current.targetPlayer.name)[0]));
    expect(view.result.current.clues.map(c => c.label)).toEqual(['College']);
    expect(view.result.current.score).toBe(5);
    act(() => view.result.current.requestClue());
    expect(view.result.current.clues.map(c => c.label)).toEqual(['First Team']);
    expect(localStorage.getItem(key)).toBe(daily);
    view.unmount();
    const restored = renderHook(useNFLCareer);
    expect(restored.result.current.score).toBe(5);
    act(() => restored.result.current.makeGuess(miss));
    expect(restored.result.current.score).toBe(4);
    act(() => restored.result.current.makeGuess(target));
    expect(restored.result.current.guessHistory).toEqual([miss, target]);
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score])).toEqual([['/nfl-career', 4]]);
    restored.unmount();
    expect(renderHook(useNFLCareer).result.current.gameStatus).toBe('won');
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it.each(['win', 'miss'])('keeps a last-clue %s available after five voluntary clues', outcome => {
    const v = renderHook(useNFLCareer);
    for (let clue = 2; clue <= 6; clue++) {
      act(() => v.result.current.requestClue());
      expect(v.result.current.cluesRevealed).toBe(clue);
      expect(v.result.current.score).toBe(7 - clue);
    }
    const held = localStorage.getItem(key);
    act(() => v.result.current.requestClue());
    expect(localStorage.getItem(key)).toBe(held);
    expect(v.result.current.gameStatus).toBe('playing');
    const target = v.result.current.targetPlayer.name;
    act(() => v.result.current.makeGuess(outcome === 'win' ? target : guessesFor(target)[0]));
    expect(v.result.current.gameStatus).toBe(outcome === 'win' ? 'won' : 'lost');
    expect(recordCompletion.mock.calls.map(([, score]) => score)).toEqual([outcome === 'win' ? 1 : 0]);
    act(() => v.result.current.requestClue());
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('drops a second action priced on the old board, including another tab', () => {
    const a = renderHook(useNFLCareer), b = renderHook(useNFLCareer);
    const before = a.result.current;
    act(() => { before.requestClue(); before.requestClue(); before.makeGuess('Wrong player'); });
    expect(a.result.current.cluesRevealed).toBe(2);
    expect(a.result.current.guessHistory).toEqual([]);
    const bytes = localStorage.getItem(key);
    act(() => b.result.current.requestClue());
    expect(localStorage.getItem(key)).toBe(bytes);
    expect(b.result.current.cluesRevealed).toBe(2);
    act(() => b.result.current.requestClue());
    expect(b.result.current.cluesRevealed).toBe(3);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('retains accepted misses and clue score across Unlimited and remount', () => {
    let view = renderHook(useNFLCareer);
    const target = view.result.current.targetPlayer.name;
    const guesses = guessesFor(target);
    guesses.forEach(name => act(() => view.result.current.makeGuess(name)));
    expect(view.result.current.cluesRevealed).toBe(3);
    act(() => view.result.current.switchMode('unlimited'));
    act(() => view.result.current.makeGuess(view.result.current.targetPlayer.name));
    act(() => view.result.current.switchMode('daily'));
    expect(view.result.current.guessHistory).toEqual(guesses);
    expect(view.result.current.cluesRevealed).toBe(3);
    expect(view.result.current.score).toBe(4);
    const bytes = localStorage.getItem(key);
    expect(bytes).toBeTruthy();
    view.unmount();
    view = renderHook(useNFLCareer);
    expect(view.result.current.targetPlayer.name).toBe(target);
    expect(view.result.current.guessHistory).toEqual(guesses);
    expect(view.result.current.cluesRevealed).toBe(3);
    expect(localStorage.getItem(key)).toBe(bytes);
    expect(recordCompletion).not.toHaveBeenCalled();
    act(() => view.result.current.makeGuess(target));
    expect(view.result.current.gameStatus).toBe('won');
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score])).toEqual([['/nfl-career', 4]]);
    view.unmount();
    view = renderHook(useNFLCareer);
    expect(view.result.current.gameStatus).toBe('won');
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('adopts the winning tab before a stale tab can finish or replace its score', () => {
    const active = renderHook(useNFLCareer);
    const stale = renderHook(useNFLCareer);
    const target = active.result.current.targetPlayer.name;
    const [miss] = guessesFor(target);
    act(() => active.result.current.makeGuess(miss));
    act(() => {
      stale.result.current.giveUp();
      stale.result.current.makeGuess(target);
    });
    expect(stale.result.current.gameStatus).toBe('playing');
    expect(stale.result.current.guessHistory).toEqual([miss]);
    expect(recordCompletion).not.toHaveBeenCalled();
    act(() => active.result.current.makeGuess(target));
    const held = localStorage.getItem(key);
    act(() => stale.result.current.giveUp());
    expect(stale.result.current.gameStatus).toBe('won');
    expect(localStorage.getItem(key)).toBe(held);
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score])).toEqual([['/nfl-career', 5]]);
  });

  it('does not write yesterday over actual progress already saved for today', () => {
    const yesterday = renderHook(useNFLCareer);
    vi.setSystemTime(new Date('2026-11-15T05:01:00Z'));
    const today = renderHook(useNFLCareer);
    const miss = guessesFor(today.result.current.targetPlayer.name)[0];
    act(() => today.result.current.makeGuess(miss));
    const held = localStorage.getItem(key);
    act(() => yesterday.result.current.giveUp());
    expect(yesterday.result.current.gameStatus).toBe('playing');
    expect(yesterday.result.current.targetPlayer).toBe(today.result.current.targetPlayer);
    expect(yesterday.result.current.guessHistory).toEqual([miss]);
    expect(localStorage.getItem(key)).toBe(held);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it.each([false, true])('keeps live misses and a finish on refused storage (silent: %s)', silent => {
    const view = renderHook(useNFLCareer);
    const target = view.result.current.targetPlayer.name;
    const [miss] = guessesFor(target);
    const attempts: string[] = [];
    const set = Storage.prototype.setItem;
    let blocked = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, bytes) {
      if (name === key) {
        attempts.push(bytes);
        if (blocked) {
          if (!silent) throw new Error('Storage denied');
          return;
        }
      }
      set.call(this, name, bytes);
    });
    act(() => view.result.current.makeGuess(miss));
    expect(view.result.current.saveWarning).toBe(true);
    act(() => view.result.current.switchMode('unlimited'));
    act(() => view.result.current.switchMode('daily'));
    expect(view.result.current.guessHistory).toEqual([miss]);
    act(() => view.result.current.makeGuess(target));
    expect(view.result.current.gameStatus).toBe('won');
    expect(view.result.current.saveWarning).toBe(true);
    expect(localStorage.getItem(key)).toBeNull();
    expect(recordCompletion, 'A refused Daily result cannot earn credit').not.toHaveBeenCalled();
    act(() => expect(settlePendingSaves()).toBe(false));
    blocked = false;
    act(() => {
      if (silent) expect(settlePendingSaves()).toBe(true);
      else view.result.current.retrySave();
      expect(recordCompletion, 'Credit must be recorded before an automatic reload can proceed').toHaveBeenCalledTimes(1);
    });
    expect(view.result.current.saveWarning).toBe(false);
    const stored = localStorage.getItem(key);
    expect(JSON.parse(stored ?? '')).toMatchObject({ guesses: [miss, target], receiptId: expect.any(String) });
    expect(attempts.filter(bytes => JSON.parse(bytes).status === 'won')).toEqual([stored, stored, stored]);
    view.unmount();
    expect(renderHook(useNFLCareer).result.current.gameStatus).toBe('won');
    expect(localStorage.getItem(key)).toBe(stored);
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score])).toEqual([['/nfl-career', 5]]);
  });

  it('does not credit a refused finish twice after a manual reload and a successful solve', () => {
    const earlier = renderHook(useNFLCareer);
    const target = earlier.result.current.targetPlayer.name;
    const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    act(() => earlier.result.current.makeGuess(target));
    expect(earlier.result.current.gameStatus).toBe('won');
    expect(localStorage.getItem(key)).toBeNull();
    earlier.unmount();
    refuse.mockRestore();

    const second = renderHook(useNFLCareer);
    expect(second.result.current.gameStatus).toBe('playing');
    act(() => second.result.current.makeGuess(target));
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score]), 'Only the accepted solve earns credit').toEqual([['/nfl-career', 6]]);
    const accepted = localStorage.getItem(key);
    second.unmount();
    expect(renderHook(useNFLCareer).result.current.gameStatus).toBe('won');
    expect(localStorage.getItem(key)).toBe(accepted);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('shows the competing result when the store reads back a different terminal receipt', () => {
    const view = renderHook(useNFLCareer);
    const target = view.result.current.targetPlayer.name;
    const peer = JSON.stringify({ date: day, status: 'lost', cluesRevealed: 3, guesses: guessesFor(target) });
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, bytes) {
      if (name === key) {
        attempts.push(bytes);
        set.call(this, name, peer);
      } else set.call(this, name, bytes);
    });
    act(() => view.result.current.makeGuess(target));
    expect(localStorage.getItem(key)).toBe(peer);
    expect(view.result.current.saveWarning).toBe(true);
    expect(recordCompletion).not.toHaveBeenCalled();
    act(() => view.result.current.retrySave());
    expect(view.result.current.gameStatus).toBe('lost');
    expect(view.result.current.cluesRevealed).toBe(3);
    expect(localStorage.getItem(key)).toBe(peer);
    expect(attempts).toHaveLength(1);
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(settlePendingSaves()).toBe(true);
  });

  it('credits only the accepted tab when two identical solves queue behind the Daily lock', async () => {
    const grants: (() => void)[] = [];
    const request = vi.fn((name: string, options: LockOptions, mutate: () => unknown) => new Promise<unknown>(resolve => {
      grants.push(() => resolve(mutate()));
    }));
    vi.stubGlobal('navigator', { locks: { request } });
    const first = renderHook(useNFLCareer);
    const second = renderHook(useNFLCareer);
    const target = first.result.current.targetPlayer.name;
    act(() => first.result.current.makeGuess(target));
    act(() => second.result.current.makeGuess(target));
    expect(request.mock.calls.map(([name, options]) => [name, options])).toEqual([
      ['dukb-career-save:nfl-career-daily', { mode: 'exclusive' }],
      ['dukb-career-save:nfl-career-daily', { mode: 'exclusive' }],
    ]);
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(localStorage.getItem(key)).toBeNull();
    expect(settlePendingSaves()).toBe(false);
    await act(async () => { grants.shift()!(); });
    const accepted = localStorage.getItem(key);
    expect(accepted).not.toBeNull();
    await act(async () => { grants.shift()!(); });
    expect(second.result.current.gameStatus).toBe('won');
    expect(localStorage.getItem(key)).toBe(accepted);
    expect(recordCompletion.mock.calls.map(([path, score]) => [path, score])).toEqual([['/nfl-career', 6]]);
    expect(settlePendingSaves()).toBe(true);
  });

  it('keeps a legacy finished result and rejects a wrong-target partial record', () => {
    const bytes = JSON.stringify({ date: day, status: 'lost', cluesRevealed: 2, guesses: ['Tom Brady'] });
    localStorage.setItem(key, bytes);
    const view = renderHook(useNFLCareer);
    expect(view.result.current.gameStatus).toBe('lost');
    expect(localStorage.getItem(key)).toBe(bytes);
    view.unmount();
    const wrongTarget = JSON.stringify({ date: day, status: 'playing', cluesRevealed: 2, guesses: ['Tom Brady'], player: 'Different name' });
    localStorage.setItem(key, wrongTarget);
    const fresh = renderHook(useNFLCareer);
    expect(fresh.result.current.gameStatus).toBe('playing');
    expect(fresh.result.current.cluesRevealed).toBe(1);
    expect(fresh.result.current.guessHistory).toEqual([]);
    expect(localStorage.getItem(key)).toBe(wrongTarget);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('opens an old in-progress save and rejects a clue count it does not account for', () => {
    const cold = renderHook(useNFLCareer);
    const player = cold.result.current.targetPlayer.name;
    cold.unmount();
    const legacy = { date: day, player, status: 'playing', cluesRevealed: 2, guesses: guessesFor(player).slice(0, 1) };
    const oldBytes = JSON.stringify(legacy);
    localStorage.setItem(key, oldBytes);
    const v = renderHook(useNFLCareer);
    expect(v.result.current.guessHistory).toEqual(legacy.guesses);
    expect(localStorage.getItem(key)).toBe(oldBytes);
    act(() => v.result.current.requestClue());
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ guesses: legacy.guesses, cluesRevealed: 3, requestedClues: 1 });
    v.unmount();
    localStorage.setItem(key, JSON.stringify({ ...legacy, cluesRevealed: 5, requestedClues: 1 }));
    expect(renderHook(useNFLCareer).result.current.cluesRevealed).toBe(1);
  });
});
