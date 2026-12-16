import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { mulberry32 } from '@/lib/leagueCore';
import { initNbaLeague } from '@/lib/nbaFrontOffice';
import { hasPendingSaves } from '@/lib/safeStorage';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nba-front-office-save-v1';
const lock = `dukb-career-save:${key}`;
const now = new Date('2026-12-12T16:00:00.000Z');
const entry = routeSaveEntry('/nba-front-office')!;
const read = () => localStorage.getItem(key);

function career(team: string, seed: number) {
  return JSON.stringify({ league: initNbaLeague(mulberry32(seed)), myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0 });
}

function pauseLocks() {
  const grants: (() => void)[] = [];
  const request = vi.fn((_name: string, _options: LockOptions, callback: () => unknown) => new Promise(resolve => {
    grants.push(() => resolve(callback()));
  }));
  vi.stubGlobal('navigator', { locks: { request } });
  return { request, grants };
}

function playOpeningRound() {
  fireEvent.click(screen.getByRole('button', { name: /Play Round 1 of 20/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('classic NBA Front Office recovery', () => {
  it('keeps an exact accepted round when the queued restore takes its turn', async () => {
    const opening = career('BOS', 314);
    const historical = career('MIA', 907);
    const backup = key + BROKEN_SAVE_MARK + '2026-12-11T12-00-00';
    localStorage.setItem(key, opening);
    localStorage.setItem(backup, historical);
    const { grants, request } = pauseLocks();
    render(<NbaFrontOfficeBoard />);

    playOpeningRound();
    expect(read()).toBe(opening);
    expect(hasPendingSaves()).toBe(true);
    expect(stageRestore(entry, backup, localStorage, now)).toEqual({ ok: true });
    const restore = runSaveKeeper();
    expect(request.mock.calls.map(([name]) => name)).toEqual([lock, lock]);

    await act(async () => { grants[0](); });
    const accepted = read();
    expect(JSON.parse(accepted!).league.round).toBe(2);
    await act(async () => { grants[1](); await restore; });
    expect(takeOutcome(entry.path)).toMatchObject({ ok: true, kept: true });
    expect(read()).toBe(historical);
    expect(backupKeysOf(entry, localStorage).map(candidate => localStorage.getItem(candidate)).filter(raw => raw === accepted)).toHaveLength(1);
  });

  it('refuses to overwrite an independently committed save while waiting for its lock', async () => {
    const opening = career('BOS', 314);
    const winning = career('MIA', 907);
    localStorage.setItem(key, opening);
    const { grants } = pauseLocks();
    render(<NbaFrontOfficeBoard />);
    playOpeningRound();
    expect(read()).toBe(opening);

    localStorage.setItem(key, winning);
    await act(async () => { grants[0](); });
    expect(read()).toBe(winning);
    expect(screen.getByText('This franchise changed in another tab. Reload to continue.')).toBeVisible();
    expect(hasPendingSaves()).toBe(false);
  });

  it('keeps a refused round for an exact retry under the native lock', async () => {
    const opening = career('BOS', 314);
    localStorage.setItem(key, opening);
    const { grants } = pauseLocks();
    render(<NbaFrontOfficeBoard />);
    const setItem = Storage.prototype.setItem;
    let refused: string | undefined;
    const writer = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key && refused === undefined) {
        refused = value;
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      setItem.call(this, name, value);
    });
    try {
      playOpeningRound();
      await act(async () => { grants[0](); });
      expect(read()).toBe(opening);
      expect(refused).toBeDefined();
      expect(hasPendingSaves()).toBe(true);
      expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved on this device.');

      fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
      await act(async () => { grants[1](); });
      expect(read()).toBe(refused);
      expect(JSON.parse(read()!).league.round).toBe(2);
      expect(hasPendingSaves()).toBe(false);
    } finally {
      writer.mockRestore();
    }
  });
});
