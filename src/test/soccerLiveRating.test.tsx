import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { DerivedGame, SeasonEvent } from '@/lib/season/core';
import { MatchClock } from '@/components/season-centre/MatchClock';
import { soccerLiveRating } from '@/lib/season/soccerLiveRating';

const goal: SeasonEvent = { min: 40, kind: 'goal', mine: true, side: 'us', pts: 1 };
const conceded: SeasonEvent = { min: 63, kind: 'goal', side: 'them', pts: 1 };
const game: DerivedGame = { md: 1, opp: 0, home: true, us: 1, them: 1, fixed: false, played: true, started: true,
  events: [goal, conceded], line: { rating: 7.8 } };
const at = (g: DerivedGame, minute: number) => soccerLiveRating(g, minute, 'ATT')?.rating;
afterEach(cleanup);

describe('Soccer Career live match rating', () => {
  it('reads only events already revealed, including a changed playable moment', () => {
    const changed = { ...game, events: [conceded], line: { rating: 4.1 } };
    expect(at(game, 39)).toBe(at(changed, 39));
    expect(at(game, 40)).toBe(7);
    expect(at(changed, 40)).toBe(6);
    expect(at(game, 89)).toBe(7);
    expect(at(game, 90)).toBe(7.8);
    expect(at(changed, 90)).toBe(4.1);
  });
  it('respects the pitch window, cards and an early exit without charging a teammate’s goal', () => {
    const sub = { ...game, started: false, onAt: 44, offAt: 65, events: [goal, { ...goal, min: 47, kind: 'assist' },
      { ...goal, min: 51, kind: 'yellow' }, { ...conceded, ownGoalBy: 'teammate' as const }, { ...goal, min: 65, kind: 'red' },
      { ...goal, min: 73 }] };
    expect([43, 44, 47, 51, 64, 65, 78].map(m => at(sub, m))).toEqual([undefined, 6, 6.7, 6.4, 6.4, 4.9, 4.9]);
    expect(at({ ...sub, played: false }, 90)).toBeUndefined();
    expect(at({ ...sub, events: [{ ...conceded, ownGoalBy: 'you' }] }, 64)).toBe(5);
  });
  it('rewards defending, removes the clean run after conceding and freezes on injury', () => {
    const g = { ...game, events: [conceded] };
    expect([1, 30, 60, 63].map(m => soccerLiveRating(g, m, 'GK')?.rating)).toEqual([6, 6.2, 6.5, 5.6]);
    expect(soccerLiveRating(g, 63, 'DEF')?.rating).toBe(5.7);
    expect(soccerLiveRating({ ...g, offAt: 62 }, 85, 'DEF')?.rating).toBe(6.5);
  });
  it('shows the previous minute at a moment hold and the saved grade at reduced-motion full time', () => {
    const props = { game, usName: 'A', themName: 'B', clock: { length: 90, label: String, words: () => 'Goal' },
      speed: 1 as const, reduced: true, paused: false, onFullTime: vi.fn(), stage: ({ shown }: { shown: number }) => <b>{at(game, shown)}</b> };
    const view = render(<MatchClock {...props} holdAt={40} />);
    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.queryByText('7.8')).toBeNull();
    view.rerender(<MatchClock {...props} />);
    expect(screen.getByText('7.8')).toBeTruthy();
    expect(props.onFullTime).toHaveBeenCalledTimes(1);
  });
});
