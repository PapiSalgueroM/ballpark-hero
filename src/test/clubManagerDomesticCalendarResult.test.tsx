import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { saveFence } from '@/lib/saveFence';
import { loadCareer, playNextEntry, startCareer, startNextSeason, trimCareer, type CareerState } from '@/lib/clubManager';
import { readClubManagerCupMatch } from '@/lib/clubManagerCupReceipt';
import { recordActivity, recordStreakDay } from '@/lib/completions';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));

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

function played(seed: number, managed = false) {
  const career = managed ? { ...scheduled, worldId: 'a'.repeat(32) } : scheduled;
  const next = seeded(seed, () => playNextEntry(career, { skipHalftime: true }));
  expect(next.kind).toBe('match');
  const admitted = loadCareer(JSON.stringify(trimCareer(next.state)))!;
  const bytes = JSON.stringify(trimCareer(admitted));
  const reloaded = loadCareer(bytes)!;
  expect(JSON.stringify(trimCareer(reloaded))).toBe(bytes);
  expect(isoDate(entryDatesOf(reloaded)[scheduled.week])).toBe('2026-09-23');
  return { career: reloaded, bytes, report: next.report! };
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


it.each([
  [782119, 1, 1, 'Real Madrid', true],
  [782112, 3, 3, 'Atlético Madrid', true],
  [782100, 2, 1, 'Real Madrid', false],
] as const)('archives the existing managed cup result and decision for seed %i', (seed, homeScore, awayScore, winner, penalties) => {
  const managed = played(seed, true);
  const earlier = played(seed);
  const event = readClubManagerCupMatch(managed.career);
  expect(readClubManagerCupMatch(earlier.career)).toBeUndefined();
  expect(managed.career.resultLog).toEqual(earlier.career.resultLog);
  expect(managed.career.cupBracket).toEqual(earlier.career.cupBracket);
  expect(event).toEqual(managed.report.cupMatchEvent);
  expect(event).toMatchObject({
    kind: 'MatchCompleted',
    timestamp: { season: 2026, round: 1, date: '2026-09-23' },
    payload: { home: 'Real Madrid', away: 'Atlético Madrid', homeScore, awayScore, stage: 'postseason' },
  });
  expect(event?.payload.decision).toEqual(penalties ? { method: 'penalties', winner } : undefined);
  expect(managed.career.managedCupReceipt?.winner).toBe(winner);

  const next = startNextSeason(managed.career);
  const nextBytes = JSON.stringify(trimCareer(next));
  const reloaded = loadCareer(nextBytes)!;
  expect(reloaded.season).toBe(2);
  expect(readClubManagerCupMatch(reloaded)).toEqual(event);
  expect(JSON.stringify(trimCareer(reloaded))).toBe(nextBytes);

  for (const copy of [
    { ...managed.career, managedCupReceipt: { ...managed.career.managedCupReceipt!, date: '2026-09-24' } },
    { ...managed.career, managedCupReceipt: { ...managed.career.managedCupReceipt!, winner: winner === 'Real Madrid' ? 'Atlético Madrid' : 'Real Madrid' } },
    { ...managed.career, managedCupReceipt: { ...managed.career.managedCupReceipt!, worldId: 'b'.repeat(32) } },
    { ...managed.career, resultLog: [...managed.career.resultLog!, managed.career.resultLog!.at(-1)!] },
  ]) {
    const bytes = JSON.stringify(trimCareer(copy));
    const admitted = loadCareer(bytes)!;
    expect(readClubManagerCupMatch(admitted)).toBeUndefined();
    expect(admitted.resultLog?.[scheduled.week]?.score ?? admitted.resultLog?.at(-1)?.score).toBe(homeScore + '-' + awayScore);
    expect(JSON.stringify(trimCareer(admitted))).toBe(bytes);
  }
});

it.each(['quick', 'live', 'calendar'] as const)('keeps the real managed cup %s decision off the report until its save is accepted', async mode => {
  vi.clearAllMocks();
  const raw = () => localStorage.getItem(SAVE_KEY)!;
  const world: CareerState = { ...scheduled, worldId: 'a'.repeat(32), inSeasonRatings: true };
  localStorage.setItem(SAVE_KEY, JSON.stringify(trimCareer(world)));
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('resume'));
  act(() => app.result.current.openSlot(1));
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  const booked = app.result.current.career!;
  expect(booked.week).toBe(scheduled.week);
  expect(isoDate(entryDatesOf(booked)[booked.week])).toBe('2026-09-23');
  const writer = Storage.prototype.setItem;
  const attempted: string[] = [];
  let allow = false;
  const put = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY && loadCareer(value)?.resultLog?.some(row => row.competition === 'cup' && row.week === booked.week)) {
      attempted.push(value);
      if (!allow) throw new DOMException('Refused managed Copa del Rey result', 'QuotaExceededError');
    }
    return writer.call(this, key, value);
  });
  let seed = 782119;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  });
  try {
    if (mode === 'live') {
      await act(async () => { await app.result.current.play(); });
      expect(app.result.current.phase).toBe('halftime');
      expect(loadCareer(raw())?.live).toBeTruthy();
    }
    const before = raw();
    const source = app.result.current.career!;
    if (mode === 'live') await act(async () => { await app.result.current.secondHalf(); });
    else if (mode === 'calendar') await act(async () => { await app.result.current.simToWeek(source.week + 1, { y: 2026, m: 9, d: 24 }); });
    else await act(async () => { await app.result.current.quickPlay(); });
    expect(attempted.length).toBeGreaterThan(0);
    const result = loadCareer(attempted[0])?.resultLog?.at(-1);
    expect(result).toMatchObject({ opp: 'Atlético Madrid', competition: 'cup' });
    if (mode !== 'live') expect(result).toMatchObject({ score: '1-1', res: 'W' });
    expect(raw()).toBe(before);
    expect(app.result.current.report, 'A refused cup write must withhold Full Time.').toBeNull();
    expect(app.result.current.career).toBe(source);
    expect(app.result.current.saveFailed).toBe(true);
    expect(recordActivity).not.toHaveBeenCalled();
    expect(recordStreakDay).not.toHaveBeenCalled();
    const draws = random.mock.calls.length;
    allow = true;
    await act(async () => { expect(await app.result.current.retrySave()).toBe(true); });
    expect(attempted.at(-1)).toBe(attempted[0]);
    expect(raw()).toBe(attempted[0]);
    expect(random.mock.calls).toHaveLength(draws);
    const accepted = loadCareer(raw())!;
    const event = readClubManagerCupMatch(accepted);
    expect(event).toMatchObject({ kind: 'MatchCompleted', worldId: world.worldId,
      timestamp: { season: 2026, round: 1, date: '2026-09-23' },
      payload: { home: 'Real Madrid', away: 'Atlético Madrid', date: '2026-09-23' } });
    expect(app.result.current.report?.cupMatchEvent).toEqual(event);
    expect(event?.payload.homeScore + '-' + event?.payload.awayScore).toBe(result?.score);
    if (mode !== 'live') {
      expect(app.result.current.report?.decidedBy).toBe('pens');
      expect(event?.payload.decision).toEqual({ method: 'penalties', winner: 'Real Madrid' });
    }
    expect(accepted.calendarAdvance?.date).toBe(mode === 'calendar' ? '2026-09-24' : undefined);
    expect(recordActivity).toHaveBeenCalledTimes(1);
    expect(recordStreakDay).toHaveBeenCalledTimes(1);
    const calendar = render(view(accepted));
    const tile = within(calendar.getByTestId('cm-calendar-grid')).getByRole('button', { name: /23 Sep:.*Copa del Rey/ });
    fireEvent.click(tile);
    expect(calendar.getByTestId('cm-calendar-day').querySelector('[data-cm-match-receipt]'))
      .toHaveAttribute('data-cm-match-receipt', event?.id);
    expect(raw()).toBe(attempted[0]);
  } finally {
    random.mockRestore();
    put.mockRestore();
    app.unmount();
    saveFence.release(SAVE_KEY);
    localStorage.clear();
    sessionStorage.clear();
  }
});
