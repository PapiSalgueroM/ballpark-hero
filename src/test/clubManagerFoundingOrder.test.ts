import { expect, it } from 'vitest';
import { foundingOrder } from '@/lib/clubManagerFoundingOrder';

const older = { age: 34, position: 'CM', rating: 82, fee: 5 } as const;
const younger = { age: 24, position: 'CM', rating: 76, fee: 6 } as const;
const choices = [older, younger];
const veterans = [older, older, older];

it('changes recommendations with the signings already made and keeps both players', () => {
  expect([...choices].sort(foundingOrder([], 'mix', 'CM'))).toEqual([older, younger]);
  expect([...choices].sort(foundingOrder(veterans, 'mix', 'CM'))).toEqual([younger, older]);
  expect([...choices].sort(foundingOrder([younger, younger, younger], 'mix', 'CM'))).toEqual([older, younger]);
  expect(choices.map(p => [p.age, p.rating, p.fee])).toEqual([[34, 82, 5], [24, 76, 6]]);
});

it('keeps the old rating, cheapest and youngest choices independent of recommendations', () => {
  for (const mode of ['rating', 'fee']) {
    expect([...choices].reverse().sort(foundingOrder(veterans, mode, 'CM'))).toEqual([older, younger]);
  }
  expect([...choices].sort(foundingOrder([], 'age', 'CM'))).toEqual([younger, older]);
});

it('keeps specialists first and leaves room for a standout veteran', () => {
  const cover = { ...younger, position: 'CAM', rating: 99 } as const;
  expect([cover, older].sort(foundingOrder(veterans, 'mix', 'CM'))[0]).toEqual(older);
  const star = { ...older, rating: 99 };
  expect([younger, star].sort(foundingOrder(veterans, 'mix', 'CM'))[0]).toEqual(star);
});

it('allows a longer peak for a goalkeeper at the same age', () => {
  const order = foundingOrder([], 'mix', '');
  expect(order({ ...older, position: 'GK' }, older)).toBeLessThan(0);
});
