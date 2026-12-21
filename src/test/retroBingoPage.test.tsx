import './dailyReload/mocks';
import { StrictMode } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RetroBingo from '@/components/player-bingo/RetroBingo';
import { dealRetro, encodeRetro, playRetro, restoreRetro, RETRO_KEY } from '@/lib/retroBingo';
import { FINISHED_BINGO_KEY } from '@/lib/playerBingoRecall';
import { FORMULA_KEY } from '@/lib/formulaBingo';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
const onReport = vi.fn();
const mount = () => render(<StrictMode><MemoryRouter initialEntries={['/player-bingo']}>
  <RetroBingo active onReport={onReport} />
</MemoryRouter></StrictMode>);
const read = () => restoreRetro(localStorage.getItem(RETRO_KEY))!;
beforeEach(() => {
  resetMocks();
  onReport.mockClear();
  localStorage.clear();
  localStorage.setItem(FINISHED_BINGO_KEY, 'standard');
  localStorage.setItem(FORMULA_KEY, 'racing');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  expect(localStorage.getItem(FINISHED_BINGO_KEY)).toBe('standard');
  expect(localStorage.getItem(FORMULA_KEY)).toBe('racing');
});

describe('Retro football persistence', () => {
  it('banks a win exactly once across StrictMode, reload and a completed practice replay', () => {
    let run = dealRetro(483);
    for (const player of run.deck) {
      if (run.choice) break;
      const match = run.tiles.find(t => !run.locked[t.id] && t.test(player));
      run = playRetro(run, match?.id ?? 'skip');
    }
    expect(run.choice).toBe(true);
    localStorage.setItem(RETRO_KEY, encodeRetro(run));
    const view = mount();
    fireEvent.click(view.getByText('Bank the win'));
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/player-bingo', run.lines * 100, 'Tester');
    view.unmount();
    const back = mount();
    fireEvent.click(back.getByText('Replay same board for practice'));
    expect(read().practice).toBe(true);
    expect(read().deck).toEqual(run.deck);
    for (const id of run.moves) {
      if (id === 'skip') fireEvent.click(back.getByText('Skip'));
      else fireEvent.click(back.getByTitle(run.tiles.find(t => t.id === id)!.label));
    }
    fireEvent.click(back.getByText('Bank the win'));
    expect(read().lines).toBe(run.lines);
    expect(read().end).toBe('banked');
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('defers to a second tab and attaches only archived player and decision context', () => {
    const board = dealRetro(37);
    localStorage.setItem(RETRO_KEY, encodeRetro(board));
    const view = mount();
    const miss = board.tiles.find(t => !t.test(board.deck[0]))!;
    fireEvent.click(view.getByTitle(miss.label));
    expect(onReport).toHaveBeenLastCalledWith(expect.objectContaining({
      mode: 'retro-2005', board: 37, lastPlayer: board.deck[0].name, lastCriterion: miss.label,
      currentPlayer: board.deck[1].name, strikes: 1, lastMove: miss.id,
    }));
    const newer = encodeRetro(playRetro(read(), 'finish'));
    localStorage.setItem(RETRO_KEY, newer);
    fireEvent.click(view.getByText('Scout profile'));
    expect(localStorage.getItem(RETRO_KEY)).toBe(newer);
    expect(view.getByText(/Another tab changed/)).toBeVisible();
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('leaves a damaged save alone until explicit replacement, then survives quota failure in memory', () => {
    localStorage.setItem(RETRO_KEY, '{old');
    const view = mount();
    expect(view.getByRole('alert')).toHaveTextContent('could not be read');
    expect(localStorage.getItem(RETRO_KEY)).toBe('{old');
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === RETRO_KEY) throw new DOMException('full', 'QuotaExceededError');
      set.call(this, key, value);
    });
    fireEvent.click(view.getByText('Replace unreadable retro board'));
    expect(view.getByText(/Progress stays in this tab/)).toBeVisible();
    fireEvent.click(view.getByText('Scout profile'));
    fireEvent.click(view.getByText('Skip'));
    expect(view.getByText(/Card 2 of 60/)).toBeVisible();
    expect(localStorage.getItem(RETRO_KEY)).toBe('{old');
  });
});
