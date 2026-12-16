import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NascarDriverSearch } from '@/components/nascar-driver/NascarDriverSearch';
import { TennisPlayerSearch } from '@/components/tennis-player/TennisPlayerSearch';
import { UfcChainSearch } from '@/components/ufc-chain/UfcChainSearch';

afterEach(cleanup);

it.each([
  {
    name: 'Combat Chain', answer: 'Jon Jones', freeText: false,
    search: (onGuess: (guess: string) => void) => <UfcChainSearch usedFighters={new Set()} onSelect={fighter => onGuess(fighter.name)}
      fighters={[{ name: 'Jon Jones', weightClass: 'Heavyweight', record: '28-1-0', wins: 28, losses: 1, draws: 0 }]} />,
  },
  {
    name: 'NASCAR', answer: 'Jeff Gordon', freeText: true,
    search: (onGuess: (guess: string) => void) => <NascarDriverSearch onGuess={onGuess} guesses={[]}
      drivers={[{ id: 'driver', driver_name: 'Jeff Gordon', common_names: [], clue_labels: [], clues: [] }]} />,
  },
  {
    name: 'Tennis', answer: 'Rafael Nadal', freeText: true,
    search: (onGuess: (guess: string) => void) => <TennisPlayerSearch onGuess={onGuess} guesses={[]}
      players={[{ id: 'player', player_name: 'Rafael Nadal', common_names: [], clues: [] }]} />,
  },
])('$name only accepts Enter when the search is open', ({ answer, freeText, search }) => {
  const guess = vi.fn();
  const view = render(search(guess));
  const input = view.getByRole('textbox');

  fireEvent.change(input, { target: { value: answer.slice(0, 3) } });
  expect(view.getByRole('button')).toHaveTextContent(answer);
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(view.queryByRole('button')).toBeNull();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(guess).not.toHaveBeenCalled();
  expect(input).toHaveValue(answer.slice(0, 3));

  fireEvent.change(input, { target: { value: ` ${answer} ` } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(guess).toHaveBeenCalledExactlyOnceWith(answer);

  fireEvent.change(input, { target: { value: '  Missing name  ' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(guess.mock.calls).toEqual(freeText ? [[answer], ['Missing name']] : [[answer]]);
});
