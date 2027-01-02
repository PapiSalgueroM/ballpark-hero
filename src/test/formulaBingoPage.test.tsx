import './dailyReload/mocks';
import { StrictMode, type ReactNode } from 'react';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PlayerBingo from '@/pages/PlayerBingo';
import { dealFormula, encodeFormula, FORMULA_KEY, playFormula, restoreFormula } from '@/lib/formulaBingo';
import { FINISHED_BINGO_KEY } from '@/lib/playerBingoRecall';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

vi.mock('@/lib/playerBingo', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/playerBingo')>();
  return { ...real,
    fetchBingoData: async () => ({ pool: Array.from({ length: 10 }, (_, i) => ({ name: 'Footballer ' + i })) }),
    buildCriteria: () => Array.from({ length: 24 }, (_, i) => ({ id: 'sport' + i, label: 'Soccer ' + i, icon: 'S', test: () => true })),
    generateBoard: (tiles: unknown[]) => tiles,
    buildDeck: (pool: unknown[]) => pool,
  };
});
vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children, headerExtra }: { children: ReactNode; headerExtra: ReactNode }) => <main>{headerExtra}{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: ({ score }: { score: string }) => <span data-score={score} /> }));

const solve35 = ['twenty', 'won2010', 'one', 'short', 'seven', 'peak4', 'peak7', 'won1980', 'six', 'teens', 'second', 'won1990', 'won1970',
  'thirty', 'no-title', 'long', 'extend', 'skip', 'peak3', 'three', 'ten', 'early', 'skip', 'peak9', 'skip', 'ten-years', 'skip', 'skip', 'skip', 'won2020', 'won1960'];
const mount = () => render(<StrictMode><HelmetProvider><MemoryRouter initialEntries={['/player-bingo']}><PlayerBingo /></MemoryRouter></HelmetProvider></StrictMode>);
type Page = ReturnType<typeof mount>;
const switchToRacing = async (view: Page) => {
  fireEvent.click(view.getByRole('button', { name: 'Formula racing' }));
  await view.findByLabelText('How to play', {}, { timeout: 45000 });
};
const read = () => restoreFormula(localStorage.getItem(FORMULA_KEY))!;
const seed35 = (count: number) => localStorage.setItem(FORMULA_KEY, encodeFormula(solve35.slice(0, count).reduce(playFormula, dealFormula(35))));
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('rules-gate-seen:/player-bingo', '1');
  resetMocks();
  const draw = crypto.getRandomValues.bind(crypto);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
    if (array instanceof Uint32Array && array.length === 1) array[0] = 12;
    else draw(array);
    return array;
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Formula racing on the real Player Bingo page', () => {
  it('keeps an in-flight football board, explains the racing game, restores pit stops and declines a third', async () => {
    const view = mount();
    fireEvent.click(await view.findByTitle('Soccer 0'));
    await switchToRacing(view);
    expect(view.getByText(/Each of the 42 drivers/)).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: 'Start racing board' }));
    const opening = read();
    fireEvent.click(view.getByLabelText('How to play'));
    const dialog = view.getByRole('dialog');
    expect(dialog).toHaveTextContent('Grand Prix');
    fireEvent.click(within(dialog).getByRole('button', { name: /Play!/ }));
    fireEvent.click(view.getByRole('button', { name: 'List view' }));
    fireEvent.click(view.getByRole('button', { name: 'Pit stop (2)' }));
    expect(read().queue.at(-1)).toEqual(opening.queue[0]);
    fireEvent.click(view.getByRole('button', { name: 'Football' }));
    expect(view.getByTitle('Soccer 0')).toBeDisabled();
    expect(view.getByText('Footballer 1')).toBeVisible();
    view.unmount();
    const back = mount();
    await switchToRacing(back);
    expect(back.getByRole('heading', { name: opening.queue[1].name })).toBeVisible();
    fireEvent.click(back.getByRole('button', { name: 'Pit stop (1)' }));
    expect(back.getByRole('button', { name: 'Pit stop (0)' })).toBeDisabled();
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('plays a full seeded board by real tile clicks, extending to blackout with exactly one credited score', async () => {
    seed35(0);
    const view = mount();
    await switchToRacing(view);
    const board = dealFormula(35);
    for (const id of solve35) {
      if (id === 'extend') {
        expect(recordCompletion).not.toHaveBeenCalled();
        fireEvent.click(view.getByText('Keep playing this board'));
      } else if (id === 'skip') fireEvent.click(view.getByText('Skip'));
      else fireEvent.click(view.getByTitle(board.tiles.find(t => t.id === id)!.label));
    }
    expect(read().end).toBe('blackout');
    expect(view.container.querySelector('[data-score]')).toHaveAttribute('data-score', '12/12 lines · 1700 pts');
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/player-bingo', 1700, 'Tester');
    fireEvent.click(view.getByRole('button', { name: 'Football' }));
    await switchToRacing(view);
    view.unmount();
    const restored = mount();
    await switchToRacing(restored);
    expect(restored.getByText('Blackout!')).toBeVisible();
    fireEvent.click(restored.getByText('New racing board'));
    expect(read().moves).toEqual([]);
    expect(read().seed).toBe(12);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(FINISHED_BINGO_KEY)).toBeNull();
  }, 90000);

  it('preserves football credit across switches, refuses stale tab settlement and banks the racing line once', async () => {
    seed35(16);
    const view = mount();
    await view.findByTitle('Soccer 0');
    for (const i of [10, 11, 12, 13]) fireEvent.click(view.getByTitle('Soccer ' + i));
    fireEvent.click(view.getByText('Bank the win'));
    const football = localStorage.getItem(FINISHED_BINGO_KEY);
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/player-bingo', 100, 'Tester');
    await switchToRacing(view);
    const other = render(<HelmetProvider><MemoryRouter initialEntries={['/player-bingo']}><PlayerBingo /></MemoryRouter></HelmetProvider>,
      { baseElement: document.body.appendChild(document.createElement('div')) });
    const home = within(view.container);
    await switchToRacing(other);
    fireEvent.click(home.getByRole('button', { name: 'Bank the win' }));
    fireEvent.click(other.getByRole('button', { name: 'Bank the win' }));
    expect(other.getByText(/This board changed in another tab/)).toBeVisible();
    expect(recordCompletion.mock.calls.map(([, score]) => score)).toEqual([100, 100]);
    fireEvent.click(home.getByRole('button', { name: 'Football' }));
    expect(recordCompletion).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(FINISHED_BINGO_KEY)).toBe(football);
  });

  it('rejects tampered progress and records a three-strike loss only on the final miss', async () => {
    localStorage.setItem(FORMULA_KEY, '{"score":1700}');
    const view = mount();
    await switchToRacing(view);
    expect(view.getByRole('alert')).toHaveTextContent('could not be verified');
    expect(localStorage.getItem(FORMULA_KEY)).toBe('{"score":1700}');
    fireEvent.click(view.getByRole('button', { name: 'Start racing board' }));
    for (let i = 0; i < 3; i++) {
      const run = read();
      expect(recordCompletion).not.toHaveBeenCalled();
      fireEvent.click(view.getByTitle(run.tiles.find(t => !t.test(run.queue[0]))!.label));
    }
    expect(read().end).toBe('strikes');
    expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/player-bingo', 0, 'Tester');
  });

  it('keeps play available and reports a refused save without updating the football archive', async () => {
    const view = mount();
    await switchToRacing(view);
    const save = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key === FORMULA_KEY) throw new Error('Quota');
      return save.call(this, key, value);
    });
    fireEvent.click(view.getByRole('button', { name: 'Start racing board' }));
    expect(view.getByText(/Storage unavailable/)).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: 'Skip' }));
    expect(view.getByText('41 of 42 left')).toBeVisible();
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(localStorage.getItem(FINISHED_BINGO_KEY)).toBeNull();
  });
});
