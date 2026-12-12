import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useClubManager } from '@/hooks/useClubManager';
import { finishSeason, loadCareer, playNextEntry, SAVE_KEY, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { packCareerPairs } from '@/lib/clubManagerParkedSave';
import { activeSlot, readSlotSave } from '@/lib/clubManagerSlots';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

const worldIdForm = /^[0-9a-f]{32}$/;

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
});

it('pins a different world ID for identical new careers, including the pending first write', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  const random = vi.spyOn(Math, 'random');
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('clubSelect'));

  const realSetItem = Storage.prototype.setItem;
  const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === SAVE_KEY) throw new Error('quota');
    return realSetItem.call(this, key, value);
  });
  random.mockImplementation(keyedRng('same-manager-world'));
  act(() => app.result.current.chooseClub('Everton'));
  act(() => app.result.current.confirmClub());
  const first = app.result.current.career!;
  expect(first.worldId).toMatch(worldIdForm);
  expect(app.result.current.saveFailed).toBe(true);
  expect(readSlotSave(1)).toBeNull();
  refused.mockRestore();
  await act(async () => { await app.result.current.retrySave(); });
  expect(loadCareer(readSlotSave(1)!)?.worldId).toBe(first.worldId);

  act(() => app.result.current.showSlots());
  act(() => app.result.current.newInSlot(2));
  random.mockImplementation(keyedRng('same-manager-world'));
  act(() => app.result.current.chooseClub('Everton'));
  act(() => app.result.current.confirmClub());
  const second = app.result.current.career!;
  expect(second.worldSeed).toBe(first.worldSeed);
  expect(second.worldId).toMatch(worldIdForm);
  expect(second.worldId).not.toBe(first.worldId);
  expect(loadCareer(readSlotSave(2)!)?.worldId).toBe(second.worldId);
  expect(loadCareer(packCareerPairs(second)!)?.worldId).toBe(second.worldId);
  app.unmount();

  const reopened = renderHook(() => useClubManager());
  await waitFor(() => expect(reopened.result.current.phase).toBe('resume'));
  act(() => reopened.result.current.openSlot(1));
  await waitFor(() => expect(reopened.result.current.phase).toBe('hub'));
  expect(activeSlot()).toBe(1);
  expect(reopened.result.current.career?.worldId).toBe(first.worldId);
  expect(loadCareer(readSlotSave(2)!)?.worldId).toBe(second.worldId);
});

it('assigns IDs to historical and custom openings while reopening an older career without one', async () => {
  const legacy = { ...startCareer('Arsenal'), inSeasonRatings: true };
  localStorage.setItem(SAVE_KEY, JSON.stringify(legacy));
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('resume'));
  act(() => app.result.current.openSlot(1));
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  expect(app.result.current.career).not.toHaveProperty('worldId');
  expect(JSON.parse(readSlotSave(1)!)).not.toHaveProperty('worldId');

  await ensureEraRosters('era2010');
  act(() => app.result.current.showSlots());
  act(() => app.result.current.newInSlot(2));
  act(() => app.result.current.chooseClub('Barcelona'));
  act(() => app.result.current.confirmClub('era2010', undefined, 'autumn'));
  const historical = app.result.current.career!;
  expect(historical.eraId).toBe('era2010');
  expect(historical.midSeasonStart).toBe('autumn');
  expect(historical.week).toBeGreaterThan(0);
  expect(historical.worldId).toMatch(worldIdForm);

  act(() => app.result.current.showSlots());
  act(() => app.result.current.newInSlot(3));
  act(() => app.result.current.confirmCustomClub('now', {
    name: 'Fixture Athletic', stadium: 'Fixture Park', leagueId: 'championship', budgetTier: 'mid', replacedClub: '',
    crest: { shape: 0, pattern: 0, color1: '#2563eb', color2: '#ffffff', initials: 'FA' },
  }));
  const custom = app.result.current.career!;
  expect(custom.customClub?.name).toBe('Fixture Athletic');
  expect(custom.worldId).toMatch(worldIdForm);
  expect(custom.worldId).not.toBe(historical.worldId);
  expect(loadCareer(readSlotSave(3)!)?.worldId).toBe(custom.worldId);
  expect(loadCareer(readSlotSave(2)!)?.worldId).toBe(historical.worldId);
  expect(JSON.parse(readSlotSave(1)!)).not.toHaveProperty('worldId');
}, 30000);

it('carries the saved ID and seed through an accepted in-season job, a summer job and a normal rollover', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('manager-world-jobs'));
  const first = turnOnNoSack(startCareer('Arsenal'))!;
  const offered: CareerState = { ...first, week: 10, jobHunt: { open: {
    club: 'Everton', league: 'premier', tier: 3, season: first.season, week: 10, matchesLeft: 0, roll: 0, status: 'accepted',
  }, cooldowns: [], sentSeason: first.season, sent: 1, summerMove: null } };
  const legacy = joinClubNow(offered)!;
  expect(legacy.clubName).toBe('Everton');
  expect(legacy).not.toHaveProperty('worldId');
  expect(legacy.worldSeed).toBe(first.worldSeed);

  const worldId = 'd'.repeat(32);
  let career = joinClubNow({ ...offered, worldId })!;
  expect(career).toMatchObject({ clubName: 'Everton', worldId, worldSeed: first.worldSeed });
  while (career.week < career.calendar.length) career = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
  career = startNextSeason(finishSeason(career).state, 'Liverpool');
  expect(career).toMatchObject({ clubName: 'Liverpool', season: 2, worldId, worldSeed: first.worldSeed });

  while (career.week < career.calendar.length) career = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
  const next = startNextSeason(finishSeason(career).state);
  expect(loadCareer(JSON.stringify(next))).toMatchObject({ clubName: 'Liverpool', season: 3, worldId, worldSeed: first.worldSeed });
}, 30000);
