import { expect, it } from 'vitest';
import { progressiveClueHints } from '@/lib/progressiveClueHints';

it('counts every legal sequence of hints and misses up to all six clues', () => {
  for (let actions = 0; actions < 6; actions++) {
    for (let sequence = 0; sequence < 2 ** actions; sequence++) {
      const guesses: string[] = [];
      let hints = 0;
      for (let i = 0; i < actions; i++) {
        if (sequence & (1 << i)) hints++;
        else guesses.push('wrong');
      }
      const round = { guesses, revealedClues: actions + 1 };
      expect(progressiveClueHints({ ...round, gameStatus: 'playing' }, 6)).toBe(hints);
      expect(progressiveClueHints({ ...round, guesses: [...guesses, 'answer'], gameStatus: 'won' }, 6)).toBe(hints);
      if (guesses.length) {
        expect(progressiveClueHints({ ...round, gameStatus: 'lost', finalClueMiss: false }, 6)).toBe(hints);
      }
      if (actions === 5) {
        expect(progressiveClueHints({ ...round, guesses: [...guesses, 'last miss'], gameStatus: 'lost', finalClueMiss: true }, 6)).toBe(hints);
      }
    }
  }
});

it('keeps ambiguous old last-clue losses unknown and restores a six-miss loss exactly', () => {
  const old = { revealedClues: 6, gameStatus: 'lost' as const, guesses: ['miss', 'miss'] };
  expect(progressiveClueHints(old, 6)).toBeNull();
  expect(progressiveClueHints({ ...old, finalClueMiss: true }, 6)).toBe(4);
  expect(progressiveClueHints({ ...old, finalClueMiss: false }, 6)).toBe(3);
  expect(progressiveClueHints({ ...old, guesses: Array(6).fill('miss') }, 6)).toBe(0);
});
