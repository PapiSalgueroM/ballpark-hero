import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NbaStatSpinner from '@/components/nba/NbaStatSpinner';
import NbaTeamSpinner from '@/components/nba/NbaTeamSpinner';
import { NBA_TEAMS } from '@/data/nbaTeams';

const challenge = { stat: 'Career Points', direction: 'highest', unit: 'points', emoji: '🏀' } as const;
const target = NBA_TEAMS.findIndex(team => team.name === 'Boston Celtics');
const scenarios = [
  { name: 'stat', duration: 1200, settled: /Build a Starting 5 optimizing/, component: (isSpinning: boolean, onFinish: () => void) =>
    <NbaStatSpinner challenge={challenge} isSpinning={isSpinning} onFinish={onFinish} /> },
  { name: 'team', duration: 1000, settled: /played for the Boston Celtics/, component: (isSpinning: boolean, onFinish: () => void) =>
    <NbaTeamSpinner teams={NBA_TEAMS} targetIndex={target} isSpinning={isSpinning} onFinish={onFinish} /> },
];
const progress = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it.each(scenarios)('reveals the selected $name at its scheduled deadline', ({ duration, settled, component }) => {
  const onFinish = vi.fn();
  render(component(true, onFinish));
  progress(duration - 1);
  expect(onFinish).not.toHaveBeenCalled();
  expect(screen.queryByText(settled)).toBeNull();
  progress(1);
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(screen.getByText(settled)).toBeInTheDocument();
  progress(10000);
  expect(onFinish).toHaveBeenCalledTimes(1);
});

it.each(scenarios)('cancels the $name spinner when the player changes screens', ({ duration, component }) => {
  const onFinish = vi.fn();
  const view = render(component(true, onFinish));
  progress(100);
  view.rerender(component(false, onFinish));
  progress(duration * 2);
  expect(onFinish).not.toHaveBeenCalled();
});

it.each(scenarios)('settles the $name with the current callback without restarting the clock', ({ duration, component }) => {
  const stale = vi.fn(), latest = vi.fn();
  const view = render(component(true, stale));
  progress(duration / 2);
  view.rerender(component(true, latest));
  progress(duration / 2);
  expect(stale).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledTimes(1);
});

it.each(scenarios)('can skip the $name animation when reduced motion is requested', ({ settled, component }) => {
  const onFinish = vi.fn();
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: true, media: query } as MediaQueryList));
  render(component(true, onFinish));
  progress(0);
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(screen.getByText(settled)).toBeInTheDocument();
});
