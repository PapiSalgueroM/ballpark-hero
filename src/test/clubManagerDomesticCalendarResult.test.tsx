import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { loadCareer, playNextEntry, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';

let scheduled: CareerState;
const view = (career: CareerState) => <CalendarScreen career={career} onSimTo={() => {}} onSetTraining={() => {}} />;

function seeded<T>(seed: number, run: () => T): T {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  });
  try { return run(); } finally { random.mockRestore(); }
}

beforeAll(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 9, 1));
  scheduled = seeded(782002, () => {
    let career = startCareer('Real Madrid');
    const round = career.calendar.findIndex(entry => entry.type === 'cup');
    expect(round).toBeGreaterThan(0);
    while (career.week < round) {
      const played = playNextEntry(career, { skipHalftime: true, untilWeek: round });
      expect(played.state.week).toBeGreaterThan(career.week);
      career = played.state;
    }
    expect(career.week).toBe(round);
    return career;
  });
});
afterAll(() => vi.restoreAllMocks());

function played(seed: number) {
  const next = seeded(seed, () => playNextEntry(scheduled, { skipHalftime: true }));
  expect(next.kind).toBe('match');
  const admitted = loadCareer(JSON.stringify(trimCareer(next.state)))!;
  const bytes = JSON.stringify(trimCareer(admitted));
  const career = loadCareer(bytes)!;
  expect(JSON.stringify(trimCareer(career))).toBe(bytes);
  expect(isoDate(entryDatesOf(career)[scheduled.week])).toBe('2026-09-23');
  return { career, bytes, report: next.report! };
}

it.each([[782112, 'L', '3-3', 'Atlético Madrid'], [782119, 'W', '1-1', 'Real Madrid']] as const)(
  'shows a real saved cup shootout on its original date with seed %i',
  (seed, outcome, score, winner) => {
    const { career, bytes, report } = played(seed);
    expect(report.decidedBy).toBe('pens');
    expect(career.cupBracket?.find(tie => tie.round === 'R16' && tie.mine)).toMatchObject({ pens: true, winner });
    render(view(career));
    const tile = within(screen.getByTestId('cm-calendar-grid')).getByRole('button', {
      name: new RegExp('23 Sep:.*Copa del Rey.*' + outcome + ' ' + score + ' on penalties'),
    });
    fireEvent.click(tile);
    expect(screen.getByTestId('cm-calendar-day')).toHaveTextContent(outcome + ' ' + score + ' on penalties');
    expect(screen.getByTestId('cm-calendar-month-list')).toHaveTextContent(outcome + ' ' + score + ' (pens)');
    expect(JSON.stringify(trimCareer(career))).toBe(bytes);
  },
);

it('keeps scheduled, open-play, old and conflicting cup results free of an unsupported penalties reason', () => {
  const rendered = render(view(scheduled));
  const grid = () => within(screen.getByTestId('cm-calendar-grid'));
  const booked = () => grid().getByRole('button', { name: /23 Sep:.*Copa del Rey/ });
  expect(booked()).not.toHaveAccessibleName(/on penalties/);

  const regular = played(782100).career;
  rendered.rerender(view(regular));
  expect(booked()).toHaveAccessibleName(/W 2-1$/);

  const won = played(782119).career;
  const older = { ...won, cupBracket: undefined };
  const conflicting = { ...won, cupBracket: won.cupBracket?.map(tie =>
    tie.mine && tie.round === 'R16' ? { ...tie, winner: 'Atlético Madrid' } : tie) };
  const duplicate = { ...won, resultLog: [...won.resultLog!, won.resultLog!.at(-1)!] };
  for (const copy of [older, conflicting, duplicate]) {
    const raw = JSON.stringify(copy);
    const reloaded = loadCareer(raw)!;
    rendered.rerender(view(reloaded));
    expect(booked()).toHaveAccessibleName(/W 1-1$/);
    expect(JSON.stringify(copy)).toBe(raw);
  }
});
