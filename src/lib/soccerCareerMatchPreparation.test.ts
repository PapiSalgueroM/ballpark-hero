import { expect, it, vi } from 'vitest';
import {
  choosePreparedAppearance, PLAYED_LEAGUE_PREPARATION, PLAYER_PREPARATION_ROUNDS, PLAYER_PREPARATION_TRUST_LIMIT,
  type PlayerPreparationInput,
} from './soccerCareerMatchPreparation';

const reserve: Readonly<PlayerPreparationInput> = Object.freeze({
  round: 2, available: true, position: 'CM', baseline: 'bench', trust: 0, previousMinutes: 0,
  choice: 'train', selectionDraw: 0.23, cameoDraw: 0.36,
});
const select = (changes: Partial<PlayerPreparationInput> = {}) => choosePreparedAppearance({ ...reserve, ...changes });

it('pins a three-round policy and gives unavailable players no match time', () => {
  expect(PLAYED_LEAGUE_PREPARATION).toBe('premier-league-player-preparation-v1');
  expect(PLAYER_PREPARATION_ROUNDS).toBe(3);
  expect(select({ available: false, baseline: 'starter', trust: 2, selectionDraw: 0, cameoDraw: 0 }))
    .toEqual({ status: 'out', appearance: null, reason: 'unavailable' });
  for (const round of [0, 1.5, 4]) {
    expect(select({ round })).toEqual({ status: 'out', appearance: null, reason: 'outside-chapter' });
  }
});

it('lets the same rested reserve earn a start from role training', () => {
  expect(select()).toEqual({ status: 'starter', appearance: { onAt: 1, offAt: 91 }, reason: 'role-training' });
  expect(select({ choice: 'recover' })).toMatchObject({ status: 'bench' });
});

it('lets recovery protect selection after a full match where training misses out', () => {
  const loaded = { previousMinutes: 90, selectionDraw: 0.60 };
  expect(select({ ...loaded, choice: 'train' })).toEqual({ status: 'out', appearance: null, reason: 'heavy-load' });
  expect(select({ ...loaded, choice: 'recover' })).toMatchObject({ status: 'bench', reason: 'recovery' });
});

it('moves a marginal decision with settled coach evidence and bounds its influence', () => {
  expect(PLAYER_PREPARATION_TRUST_LIMIT).toBe(2);
  const close = { choice: 'recover', selectionDraw: 0.22 } as const;
  expect(select(close)).toMatchObject({ status: 'bench' });
  expect(select({ ...close, trust: 1 })).toMatchObject({ status: 'starter', reason: 'coach-trust' });
  const outOfForm = { choice: 'recover', selectionDraw: 0.15 } as const;
  expect(select(outOfForm)).toMatchObject({ status: 'starter' });
  expect(select({ ...outOfForm, trust: -1 })).toMatchObject({ status: 'bench', reason: 'coach-trust' });
  expect(select({ ...close, trust: 200 })).toEqual(select({ ...close, trust: 2 }));
  expect(select({ ...close, trust: -200 })).toEqual(select({ ...close, trust: -2 }));
});

it('preserves the advantage of the underlying selection role at the same readiness', () => {
  const sameMatch = { choice: 'recover', selectionDraw: 0.50 } as const;
  expect(select({ ...sameMatch, baseline: 'starter' })).toMatchObject({ status: 'starter', reason: 'usual-role' });
  expect(select({ ...sameMatch, baseline: 'bench' })).toMatchObject({ status: 'bench', reason: 'usual-role' });
  expect(select({ ...sameMatch, baseline: 'out' })).toEqual({ status: 'out', appearance: null, reason: 'competition' });
});

it('separates an unused bench spot from a cameo inside the legal match window', () => {
  const bench = { selectionDraw: 0.40 };
  for (const cameoDraw of [0, 0.28, 0.67]) {
    const selected = select({ ...bench, cameoDraw });
    expect(selected.status).toBe('bench');
    expect(selected.appearance).not.toBeNull();
    expect(selected.appearance!.onAt).toBeGreaterThanOrEqual(66);
    expect(selected.appearance!.onAt).toBeLessThanOrEqual(80);
    expect(selected.appearance!.offAt).toBe(91);
  }
  expect(select({ ...bench, cameoDraw: 0.92 })).toMatchObject({ status: 'bench', appearance: null });
  expect(select({ ...bench, position: 'GK', cameoDraw: 0 })).toMatchObject({ status: 'bench', appearance: null });
});

it('shows the intended selection effects across 100 paired draws', () => {
  function starts(choice: PlayerPreparationInput['choice'], previousMinutes: number): number {
    return Array.from({ length: 100 }, (_, index) => select({
      choice, previousMinutes, selectionDraw: (index + 0.5) / 100,
    })).filter(selection => selection.status === 'starter').length;
  }

  expect(starts('train', 0)).toBe(28);
  expect(starts('recover', 0)).toBe(18);
  expect(starts('train', 90)).toBe(2);
  expect(starts('recover', 90)).toBe(14);
});

it('uses only the supplied draws and rejects invalid numeric evidence', () => {
  const rng = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Unexpected random draw'); });
  try {
    expect(choosePreparedAppearance(reserve)).toEqual(choosePreparedAppearance(reserve));
    expect(rng).not.toHaveBeenCalled();
    for (const evidence of [{ selectionDraw: NaN }, { cameoDraw: 1 }, { trust: Infinity }, { previousMinutes: NaN }]) {
      expect(select(evidence)).toEqual({ status: 'out', appearance: null, reason: 'invalid-input' });
    }
  } finally {
    rng.mockRestore();
  }
});
