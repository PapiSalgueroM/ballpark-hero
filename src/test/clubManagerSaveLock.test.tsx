import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useClubManager } from '@/hooks/useClubManager';
import { expiringPlayers, loadCareer, saveCareer, startCareer, playNextEntry, markLiveMinute } from '@/lib/clubManager';
import { readClubManagerClock, rememberClubManagerClock } from '@/lib/clubManagerLiveClockResume';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { createSaveFence, saveFence } from '@/lib/saveFence';
import { settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
}));

let grants: (() => void)[];
let denies: (() => void)[];
let request: ReturnType<typeof vi.fn>;

function pauseLocks() {
  grants = [];
  denies = [];
  request = vi.fn((_name: string, _options: LockOptions, callback: () => unknown) =>
    new Promise<unknown>((resolve, reject) => {
      grants.push(() => {
        try { resolve(callback()); } catch (error) { reject(error); }
      });
      denies.push(() => reject(new DOMException('Lock denied', 'SecurityError')));
    }));
  vi.stubGlobal('navigator', { locks: { request } });
}

async function openSaved() {
  const hook = renderHook(() => useClubManager());
  await waitFor(() => expect(hook.result.current.phase).toBe('resume'));
  act(() => hook.result.current.resume());
  return hook;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  saveFence.release(SAVE_KEY);
});

afterEach(() => {
  vi.unstubAllGlobals();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  sessionStorage.clear();
});

describe('Club Manager active browser saves', () => {
  it.each(['renew', 'renewWithClause'] as const)('charges a queued duplicate %s only once', async command => {
    const career = { ...startCareer('Brentford'), budget: 400 };
    const player = expiringPlayers(career)[0];
    expect(saveCareer(career)).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY);
    pauseLocks();

    let first: ReturnType<typeof hook.result.current.renew>;
    let second: ReturnType<typeof hook.result.current.renew>;
    act(() => {
      first = hook.result.current[command](player.id);
      second = hook.result.current[command](player.id);
    });
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
    expect(request).toHaveBeenCalledTimes(2);
    await act(async () => {
      grants[0]();
      await expect(first!).resolves.toBe(true);
      const accepted = localStorage.getItem(SAVE_KEY)!;
      expect(accepted).not.toBe(before);
      grants[1]();
      await expect(second!).resolves.toBe(false);
      expect(localStorage.getItem(SAVE_KEY)).toBe(accepted);
    });
    expect(loadCareer()?.squad.find(candidate => candidate.id === player.id)?.contractYears).toBeGreaterThan(1);
  });

  it('acknowledges a formation change only after the shared active lock grants the write', async () => {
    expect(saveCareer(startCareer('Everton'))).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY);
    const formation = hook.result.current.career!.formationIndex === 1 ? 0 : 1;
    pauseLocks();

    let outcome: ReturnType<typeof hook.result.current.setFormationIndex>;
    act(() => { outcome = hook.result.current.setFormationIndex(formation); });
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
    expect(hook.result.current.career?.formationIndex).not.toBe(formation);
    expect(settlePendingSaves()).toBe(false);
    expect(request).toHaveBeenCalledExactlyOnceWith('dukb-cm-save:dukb-club-manager-save', { mode: 'exclusive' }, expect.any(Function));

    await act(async () => {
      grants[0]();
      await expect(outcome!).resolves.toBe(true);
    });
    expect(loadCareer()?.formationIndex).toBe(formation);
    expect(hook.result.current.career?.formationIndex).toBe(formation);
    expect(settlePendingSaves()).toBe(true);
    hook.unmount();
  });

  it('refuses a queued ordinary write when another tab saves first', async () => {
    expect(saveCareer(startCareer('Everton'))).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY)!;
    const otherTab = createSaveFence(localStorage);
    otherTab.adopt(SAVE_KEY);
    pauseLocks();
    act(() => hook.result.current.setMentality('attacking'));
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);

    const committed = JSON.stringify({ ...JSON.parse(before), mentality: 'defensive' });
    expect(otherTab.write(SAVE_KEY, () => { localStorage.setItem(SAVE_KEY, committed); return true; })).toBe('written');
    await act(async () => grants[0]());
    expect(localStorage.getItem(SAVE_KEY)).toBe(committed);
    expect(hook.result.current.saveMoved).toBe(true);
    hook.unmount();
  });

  it('refuses a denied native lock without committing the proposed formation', async () => {
    expect(saveCareer(startCareer('Everton'))).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY);
    const formation = hook.result.current.career!.formationIndex === 1 ? 0 : 1;
    pauseLocks();

    let outcome: ReturnType<typeof hook.result.current.setFormationIndex>;
    act(() => { outcome = hook.result.current.setFormationIndex(formation); });
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => {
      denies[0]();
      await expect(outcome!).resolves.toBe(false);
    });
    expect(hook.result.current.saveFailed).toBe(true);
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
    expect(hook.result.current.career?.formationIndex).not.toBe(formation);
    hook.unmount();
  });

  it('reopens the reached live minute without writing the active save on page teardown', async () => {
    let career = startCareer('Everton');
    for (let i = 0; !career.live && i < 20; i++) career = playNextEntry(career).state;
    expect(career.live).toBeTruthy();
    expect(saveCareer(career)).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY);
    const expected = markLiveMinute(hook.result.current.career!, 19);
    expect(expected.live?.minute).toBeGreaterThan(0);
    pauseLocks();

    act(() => hook.result.current.markMinute(19));
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
    hook.unmount();

    vi.stubGlobal('navigator', { locks: { request: (_name: string, _options: LockOptions, callback: () => unknown) => Promise.resolve().then(callback) } });
    const reopened = await openSaved();
    expect(reopened.result.current.career?.live?.minute).toBe(expected.live?.minute);
    reopened.unmount();
  });

  it('does not attach a detached clock to the career restored by another tab', async () => {
    let career = startCareer('Everton');
    for (let i = 0; !career.live && i < 20; i++) career = playNextEntry(career).state;
    expect(career.live).toBeTruthy();
    expect(saveCareer(career)).toBe(true);
    const hook = await openSaved();
    const before = localStorage.getItem(SAVE_KEY)!;
    const baselineMinute = hook.result.current.career?.live?.minute;
    const otherTab = createSaveFence(localStorage);
    otherTab.adopt(SAVE_KEY);
    pauseLocks();

    act(() => hook.result.current.markMinute(19));
    expect(hook.result.current.career?.live?.minute).toBeGreaterThan(baselineMinute ?? 0);
    expect(localStorage.getItem(SAVE_KEY) === before).toBe(true);
    const restored = JSON.stringify({ ...JSON.parse(before), boardConfidence: 60 });
    expect(otherTab.write(SAVE_KEY, () => { localStorage.setItem(SAVE_KEY, restored); return true; })).toBe('written');
    hook.unmount();
    expect(localStorage.getItem(SAVE_KEY) === restored).toBe(true);

    vi.stubGlobal('navigator', { locks: { request: (_name: string, _options: LockOptions, callback: () => unknown) => Promise.resolve().then(callback) } });
    const reopened = await openSaved();
    expect(reopened.result.current.career?.boardConfidence).toBe(60);
    expect(reopened.result.current.career?.live?.minute).toBe(baselineMinute);
    reopened.unmount();
  });

  it('keeps the current clock when a tab writes a receipt from an older generation afterward', () => {
    let career = startCareer('Everton');
    for (let i = 0; !career.live && i < 20; i++) career = playNextEntry(career).state;
    const live = career.live!;
    const previous = { raw: 'previous acknowledged save', generation: '4' };
    const current = { raw: 'current acknowledged save', generation: '5' };

    rememberClubManagerClock(localStorage, 1, current, { ...live, minute: 21 });
    rememberClubManagerClock(localStorage, 1, previous, { ...live, minute: 19 });
    expect(readClubManagerClock(localStorage, 1, current, live)?.minute).toBe(21);

    rememberClubManagerClock(localStorage, 1, current, { ...live, minute: 22 });
    expect(readClubManagerClock(localStorage, 1, previous, live)).toBeNull();
    expect(readClubManagerClock(localStorage, 1, current, live)?.minute).toBe(22);
  });
});
