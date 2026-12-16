import { cleanup, fireEvent, render, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import F1Bingo from '@/pages/F1Bingo';
import { recordCompletion } from '@/lib/completions';
import { dealF1Bingo, f1BingoFinished, f1BingoScore, playF1Bingo } from '@/lib/f1Bingo';

vi.mock('@/components/game/GameShell', () => ({
  GameShell: ({ headerExtra, children }: { headerExtra: ReactNode; children: ReactNode }) => <>{headerExtra}{children}</>,
}));
vi.mock('@/components/game/RulesGate', () => ({
  RulesGate: ({ title, children }: { title: string; children: ReactNode }) => <section aria-label={title}>{children}</section>,
}));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), getCurrentPlayerName: () => 'Fan' }));

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); });

it('plays the shown queue, gives a strike for an invalid square and offers another board', () => {
  vi.spyOn(Math, 'random').mockReturnValueOnce(0.2).mockReturnValueOnce(0.3);
  const view = render(<F1Bingo />);
  expect(view.getByRole('region', { name: 'How to Play Formula 1 Bingo' })).toHaveTextContent('Lewis Hamilton fits');
  fireEvent.click(view.getByRole('button', { name: 'Deal a board' }));
  let model = dealF1Bingo('0.2');
  const board = view.getByRole('region', { name: 'Bingo board' });
  const closed = () => within(board).queryByRole('heading', { name: 'Board closed' });
  expect(recordCompletion).not.toHaveBeenCalled();
  for (let attempt = 0; attempt < 3; attempt++) {
    const driver = model.deck[model.next];
    expect(within(board).getByRole('heading', { name: driver.name })).toBeVisible();
    const index = model.clues.findIndex(clue => clue && !clue.fits(driver));
    expect(index).toBeGreaterThanOrEqual(0);
    const clue = model.clues[index]!;
    fireEvent.click(within(board).getByRole('button', { name: clue.label }));
    model = playF1Bingo(model, index);
    expect(within(board).getByText(`${driver.name} does not fit “${clue.label}”.`)).toBeVisible();
    expect(Boolean(closed())).toBe(attempt === 2);
  }
  expect(within(board).getByText('0/100 points')).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/f1-bingo', 0, 'Fan', 0);
  fireEvent.click(within(board).getByRole('button', { name: 'Deal another board' }));
  expect(within(board).getByRole('heading', { name: dealF1Bingo('0.3').deck[0].name })).toBeVisible();
  expect(within(board).getByText('Driver 1 of 18 · 0/3 strikes')).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledTimes(1);
});

it('records a 100-point win with the number of matched drivers once', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.2);
  const view = render(<F1Bingo />);
  const board = within(view.getByRole('region', { name: 'Bingo board' }));
  fireEvent.click(board.getByRole('button', { name: 'Deal a board' }));
  const game = dealF1Bingo('0.2');
  const first = game.deck.find(driver => game.clues[0]!.fits(driver))!;
  const second = game.deck.find(driver => driver !== first && game.clues[8]!.fits(driver))!;
  for (const driver of game.deck) {
    const clue = driver === first ? game.clues[0] : driver === second ? game.clues[8] : null;
    fireEvent.click(board.getByRole('button', { name: clue?.label ?? 'Skip driver' }));
    if (board.queryByRole('heading', { name: 'Bingo!' })) break;
  }
  expect(board.getByText('100/100 points')).toBeVisible();
  expect(recordCompletion).toHaveBeenCalledExactlyOnceWith('/f1-bingo', 100, 'Fan', 2);
});

it('treats skips and locked-square taps separately and awards exactly 100 for a line', () => {
  let game = dealF1Bingo('skip-and-line');
  const [a, b] = [0, 8];
  const first = game.deck.find(driver => game.clues[a]!.fits(driver))!;
  const second = game.deck.find(driver => driver !== first && game.clues[b]!.fits(driver))!;
  expect(first.name).not.toBe(second.name);
  const distractor = game.deck.find(driver => driver !== first && driver !== second)!;
  game = { ...game, deck: [distractor, first, second] };
  expect(playF1Bingo(game, 4)).toBe(game);
  game = playF1Bingo(game, null);
  expect(game).toMatchObject({ next: 1, strikes: 0 });
  game = playF1Bingo(game, a);
  expect(game.marked[a]).toBe(first.name);
  expect(f1BingoScore(game)).toBe(10);
  expect(playF1Bingo(game, a)).toBe(game);
  game = playF1Bingo(game, b);
  expect(game.marked[b]).toBe(second.name);
  expect(f1BingoFinished(game)).toBe(true);
  expect(f1BingoScore(game)).toBe(100);
  expect(playF1Bingo(game, null)).toBe(game);
});
