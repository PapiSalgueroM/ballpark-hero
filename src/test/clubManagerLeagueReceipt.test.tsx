import { act, cleanup, fireEvent, render, renderHook, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { loadCareer, playNextEntry, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, startCareer, startNextSeason } from '@/lib/clubManager';
import { readClubManagerLeagueEvents } from '@/lib/clubManagerLeagueReceipt';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { isoDate, shortDate } from '@/lib/calDate';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { recordActivity, recordStreakDay } from '@/lib/completions';
import { keyedRng } from '@/lib/keyedRng';
import { createSaveFence, saveFence } from '@/lib/saveFence';
import { hasPendingSaves } from '@/lib/safeStorage';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const raw = () => localStorage.getItem(SAVE_KEY)!;
const kickoff = { y: 2026, m: 8, d: 22 };
const quietDay = { y: 2026, m: 8, d: 24 };

function seed() {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 12));
  return vi.spyOn(Math, 'random').mockImplementation(keyedRng('calendar-accepted-date-read'));
}

async function appoint() {
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('clubSelect'));
  act(() => app.result.current.chooseClub('Everton'));
  await act(async () => { await app.result.current.confirmClub('now'); });
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  return app;
}

async function reopen() {
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('resume'));
  act(() => app.result.current.openSlot(1));
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  return app;
}

it.each(['quick', 'live', 'calendar'] as const)('accepts the same 2026 managed fixture through %s only after its exact save', async mode => {
  const random = seed();
  const app = await appoint();
  expect(entryDatesOf(app.result.current.career!)[0]).toEqual(kickoff);
  if (mode === 'live') {
    await act(async () => { await app.result.current.play(); });
    expect(app.result.current.phase).toBe('halftime');
    expect(loadCareer(raw())!.live).toBeTruthy();
  }
  const before = raw();
  const original = app.result.current.career!;
  const write = Storage.prototype.setItem;
  const attempted: string[] = [];
  let allow = false;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY && JSON.parse(value).managedLeagueArchive?.matches.length) {
      attempted.push(value);
      if (!allow) {
        if (mode === 'calendar') return;
        throw new DOMException('Refused Club Manager fixture', 'QuotaExceededError');
      }
    }
    return write.call(this, key, value);
  });
  await act(async () => {
    if (mode === 'quick') await app.result.current.quickPlay();
    else if (mode === 'live') await app.result.current.secondHalf();
    else await app.result.current.simToWeek(1, quietDay);
  });
  expect(attempted.length).toBeGreaterThan(0);
  expect(raw()).toBe(before);
  expect(app.result.current.career).toBe(original);
  expect(app.result.current.report).toBeNull();
  expect(app.result.current.saveFailed).toBe(true);
  expect(hasPendingSaves()).toBe(true);
  expect(recordActivity).not.toHaveBeenCalled();
  expect(recordStreakDay).not.toHaveBeenCalled();
  const prepared = attempted[0];
  const draws = random.mock.calls.length;
  await act(async () => { await app.result.current.quickPlay(); });
  expect(attempted[0]).toBe(prepared);
  if (mode === 'live') {
    act(() => app.result.current.markMinute(90));
    expect(raw()).toBe(before);
    expect(app.result.current.career).toBe(original);
  }
  expect(random.mock.calls).toHaveLength(draws);
  allow = true;
  await act(async () => { expect(await app.result.current.retrySave()).toBe(true); });
  expect(raw()).toBe(prepared);
  expect(random.mock.calls).toHaveLength(draws);
  expect(app.result.current.phase).toBe('matchResult');
  expect(recordActivity).toHaveBeenCalledTimes(1);
  expect(recordStreakDay).toHaveBeenCalledTimes(1);
  expect(hasPendingSaves()).toBe(false);
  const accepted = loadCareer(raw())!;
  const [event] = readClubManagerLeagueEvents(accepted);
  expect(event).toMatchObject({
    kind: 'MatchCompleted', worldId: accepted.worldId,
    timestamp: { season: 2026, round: 1, date: '2026-08-22' },
    source: { adapter: 'club-manager', edition: 'premier-2026-27-v1', rulesetVersion: 'premier-played-2026-v1' },
    payload: { home: 'Everton', away: 'Crystal Palace', round: 1, date: '2026-08-22', edition: { worldId: accepted.worldId } },
  });
  expect(event.payload.homeScore + '-' + event.payload.awayScore).toBe(accepted.resultLog![0].score);
  expect(app.result.current.report?.leagueMatchEvent).toEqual(event);
  expect(accepted.calendarAdvance?.date).toBe(mode === 'calendar' ? isoDate(quietDay) : undefined);
  app.unmount();

  const resumed = await reopen();
  expect(raw()).toBe(prepared);
  expect(readClubManagerLeagueEvents(resumed.result.current.career!)).toEqual([event]);
  const calendar = render(<CalendarScreen career={resumed.result.current.career!} onSimTo={resumed.result.current.simToWeek} onSetTraining={resumed.result.current.setTraining} />);
  fireEvent.click(within(calendar.getByTestId('cm-calendar-grid')).getByRole('button', { name: new RegExp('^' + shortDate(kickoff) + ':') }));
  expect(calendar.getByTestId('cm-calendar-day').querySelector('[data-cm-match-receipt]')).toHaveAttribute('data-cm-match-receipt', event.id);
  if (mode === 'calendar') {
    allow = false;
    const secondAttemptIndex = attempted.length;
    await act(async () => { await resumed.result.current.quickPlay(); });
    expect(raw()).toBe(prepared);
    expect(readClubManagerLeagueEvents(resumed.result.current.career!)).toEqual([event]);
    expect(resumed.result.current.report).toBeNull();
    allow = true;
    await act(async () => { expect(await resumed.result.current.retrySave()).toBe(true); });
    expect(raw()).toBe(attempted[secondAttemptIndex]);
    const [retained, second] = readClubManagerLeagueEvents(loadCareer(raw())!);
    expect(retained).toEqual(event);
    expect(second.timestamp).toEqual({ season: 2026, round: 2, date: '2026-08-29' });
  }
});

it('discards a queued first fixture if another tab accepts a newer save', async () => {
  const random = seed();
  const app = await appoint();
  const before = raw();
  const other = createSaveFence(localStorage);
  other.adopt(SAVE_KEY);
  let grant: () => void = () => { throw Error('No match lock was requested'); };
  vi.stubGlobal('navigator', { locks: {
    request: (_name: string, _options: LockOptions, work: () => void) => new Promise<void>((resolve, reject) => {
      grant = () => { try { resolve(work()); } catch (error) { reject(error); } };
    }),
  } });
  act(() => { void app.result.current.quickPlay(); });
  const draws = random.mock.calls.length;
  const changed = JSON.stringify({ ...JSON.parse(before), mentality: 'defensive' });
  expect(other.write(SAVE_KEY, () => { localStorage.setItem(SAVE_KEY, changed); return true; })).toBe('written');
  await act(async () => grant());
  expect(raw()).toBe(changed);
  expect(app.result.current.saveMoved).toBe(true);
  expect(app.result.current.report).toBeNull();
  expect(recordActivity).not.toHaveBeenCalled();
  expect(random.mock.calls).toHaveLength(draws);
});

it('preserves existing scores, retains the accepted year through rollover, and withholds conflicting optional history', () => {
  seed();
  const legacy = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1 });
  const world = { ...legacy, worldId: 'a'.repeat(32) };
  seed();
  const oldResult = playNextEntry(legacy, { skipHalftime: true });
  seed();
  const settled = playNextEntry(world, { skipHalftime: true });
  expect(settled.state.resultLog).toEqual(oldResult.state.resultLog);
  expect(oldResult.state).not.toHaveProperty('managedLeagueArchive');
  expect(readClubManagerLeagueEvents(oldResult.state)).toEqual([]);
  const [event] = readClubManagerLeagueEvents(settled.state);
  expect(event).toBeDefined();
  const advanced = startNextSeason(settled.state);
  const saved = loadCareer(JSON.stringify(advanced))!;
  expect(saved.season).toBe(2);
  expect(readClubManagerLeagueEvents(saved)).toEqual([event]);
  const corrupt = structuredClone(settled.state);
  const receipt = corrupt.managedLeagueArchive!.matches[0];
  corrupt.managedLeagueArchive!.matches = [[receipt[0], receipt[1], '2026-08-24', receipt[3], receipt[4]]];
  const restored = loadCareer(JSON.stringify(corrupt))!;
  expect(restored.managedLeagueArchive).toEqual(corrupt.managedLeagueArchive);
  expect(restored.resultLog).toEqual(oldResult.state.resultLog);
  expect(readClubManagerLeagueEvents(restored)).toEqual([]);
  const mismatchedBook = structuredClone(settled.state);
  const score = mismatchedBook.pairResults!.premier['Everton|Crystal Palace'];
  mismatchedBook.pairResults!.premier['Everton|Crystal Palace'] = [score[0] + 1, score[1]];
  expect(readClubManagerLeagueEvents(mismatchedBook)).toEqual([]);
});
