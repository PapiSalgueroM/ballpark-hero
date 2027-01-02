import { keyedRng } from './keyedRng';

export type PenaltyAim = 'left' | 'centre' | 'right';

export function penaltyHint(fixture: string) {
  return keyedRng(fixture + '|lean')() < .5 ? 'left' : 'right';
}

// The opponent can disguise the direction. Keep the direction and
// conversion draws in their original order for domestic finals and playoffs.
export function resolveSpotKick(keeper: boolean, hint: 'left' | 'right', aim: PenaltyAim, rng: () => number) {
  const roll = rng();
  const other: PenaltyAim = roll < .56 ? hint : roll < .75 ? 'centre' : hint === 'left' ? 'right' : 'left';
  const scored = rng() < (other === aim ? .42 : (keeper ? other : aim) === 'centre' ? .80 : .91);
  return { other, scored };
}
