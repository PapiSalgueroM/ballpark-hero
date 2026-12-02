import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LiveSimScreen } from '@/components/club-manager/LiveSimScreen';
import { lateEqualizerTrigger, liveFeed, liveStatsAt, markLiveMinute, playNextEntry, startCareer, startSecondHalf } from '@/lib/clubManager';
import type { LateEqualizerPlan } from '@/lib/clubManagerLateEqualizer';

function seeded<T>(seed: number, run: () => T): T {
  const previous = Math.random;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return run(); } finally { Math.random = previous; }
}

afterEach(() => { cleanup(); vi.useRealTimers(); });

it.each(['ask', 'auto'] as const)('shows the awarded penalty and updates live stats before the late equalizer response (%s)', async decision => {
  vi.useFakeTimers();
  const manager = seeded(12207, () => startCareer('Brentford'));
  const lateEqualizerPlan: LateEqualizerPlan = { version: 1, decision, fallback: 'hold' };
  // The engine supports penalty reviews as an optional kind. The production switch currently plays goal reviews alone.
  const first = seeded(2178890802, () => playNextEntry(manager, { lateEqualizerPlan, varReviews: ['goal', 'penalty'] }));
  const second = seeded(3854400866, () => startSecondHalf(first.state))!;
  expect(second.live?.opponent).toBe('Tottenham');
  expect(lateEqualizerTrigger(second)).toEqual({ minute: 82, goals: 2 });
  const incidents = liveFeed(second.live!).filter(event => event.minute === 82 && event.side === 'opp');
  expect(incidents).toContainEqual(expect.objectContaining({ kind: 'var', review: expect.objectContaining({ decision: 'awarded' }) }));
  expect(incidents).toContainEqual(expect.objectContaining({ kind: 'goal', penalty: true }));

  const career = markLiveMinute(second, 90);
  expect(career.live?.minute).toBe(82);
  const onLateEqualizer = vi.fn(() => true);
  const { container } = render(<LiveSimScreen career={career} live={career.live!} report={null} clubColor="#86bced"
    onSub={vi.fn()} onShape={vi.fn()} onTalk={vi.fn()} onSecondHalf={vi.fn()} onExit={vi.fn()}
    onStartSecondHalf={vi.fn()} onStartExtraTime={vi.fn()} onChange={vi.fn()} onMark={vi.fn()} onLateEqualizer={onLateEqualizer} />);
  const score = (side: 'me' | 'opp') => container.querySelector(`[data-cm-live-score] [data-cm-score-of="${side}"]`)?.textContent;
  const shots = () => container.querySelector('[data-cm-live-stat="Shots (on target)"] [data-cm-live-stat-n="theirs"]')?.textContent;
  const storedStats = liveStatsAt(career.live!, 82);
  expect(screen.getByText('VAR: checking for a penalty')).toBeInTheDocument();
  expect(score('me')).toBe('2');
  expect(score('opp')).toBe('1');
  expect(shots()).toBe(`${storedStats.oppShots - 1} (${storedStats.oppOnTarget - 1})`);
  expect(screen.queryByText('They equalized')).not.toBeInTheDocument();
  expect(onLateEqualizer).not.toHaveBeenCalled();

  await act(async () => { vi.advanceTimersByTime(2600); });
  expect(container.querySelector('[data-cm-var]')).not.toBeInTheDocument();
  expect(score('opp')).toBe('2');
  expect(shots()).toBe(`${storedStats.oppShots} (${storedStats.oppOnTarget})`);
  if (decision === 'ask') {
    const prompt = container.querySelector<HTMLElement>('[data-cm-late-equalizer-decision]')!;
    expect(within(prompt).getByText('82′ · 2-2. Choose how to finish this match.')).toBeInTheDocument();
    expect(onLateEqualizer).not.toHaveBeenCalled();
    fireEvent.click(within(prompt).getByRole('button', { name: 'Protect the point' }));
  }
  expect(onLateEqualizer).toHaveBeenCalledExactlyOnceWith(82, 'hold');
});
