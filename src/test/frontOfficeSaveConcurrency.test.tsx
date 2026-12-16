import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import NflBoard from '@/components/front-office/FrontOfficeBoard';
import MlbBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NhlBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { nhlCareerKitLoader } from '@/components/nhl-front-office/nhlCareerKitLoad';
import { initLeague } from '@/lib/frontOffice';
import { initMlbLeague } from '@/lib/mlbFrontOffice';
import { initNhlLeague } from '@/lib/nhlFrontOffice';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';
import { settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const titles = [
  { sport: 'NFL', path: '/front-office', Board: NflBoard, init: initLeague, team: 'SEA', period: 'week', action: 'Play Week 4' },
  { sport: 'MLB', path: '/mlb-front-office', Board: MlbBoard, init: initMlbLeague, team: 'BOS', period: 'round', action: 'Play Round 4' },
  { sport: 'NHL', path: '/nhl-front-office', Board: NhlBoard, init: initNhlLeague, team: 'BOS', period: 'round', action: 'Play Round 4' },
] as const;

const get = (key: string) => localStorage.getItem(key);
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

beforeAll(async () => { await Promise.all([loadNflCareerKit(), nhlCareerKitLoader.load()]); });
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(0.52);
});
afterEach(() => {
  cleanup();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.restoreAllMocks();
  localStorage.clear();
});

function queuedLocks() {
  const waiting: ((reject: boolean) => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) => new Promise((resolve, reject) => {
    waiting.push(refuse => {
      if (refuse) reject(new DOMException('Lock denied', 'SecurityError'));
      else resolve(callback({ name, mode: options.mode ?? 'exclusive' }));
    });
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    grant: async (refuse = false) => {
      const next = waiting.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(refuse); });
    },
  };
}

function open(c: typeof titles[number]) {
  const entry = routeSaveEntry(c.path)!;
  const key = entry.saveKey;
  const league = c.init(() => 0.52);
  const save = (period: number) => JSON.stringify({
    league: { ...league, [c.period]: period }, myTeam: c.team, phase: 'hub', titles: 0, seasonsPlayed: 0,
    draftClass: null, picksLeft: 0, mandate: null, trust: 70, fired: false, pressTilt: 0, seasonTradeLine: null, postseason: null,
  });
  const active = save(4);
  const earlier = save(3);
  const backup = key + BROKEN_SAVE_MARK + '2026-12-12T18-00-00';
  localStorage.setItem(key, active);
  localStorage.setItem(backup, earlier);
  localStorage.setItem('another-game', 'unrelated bytes');
  const view = render(<c.Board />);
  if (c.sport === 'MLB') fireEvent.click(view.getByText('Play', { exact: true }));
  else fireEvent.click(view.getByRole('button', { name: /^🏟️/ }));
  expect(get(key) === active).toBe(true);
  return {
    view, key, active, earlier,
    play: () => fireEvent.click(view.getByRole('button', { name: new RegExp(c.action + '$') })),
    stage: () => expect(stageRestore(entry, backup, localStorage)).toEqual({ ok: true }),
    copies: () => backupKeysOf(entry, localStorage).map(get),
  };
}

for (const c of titles) describe(c.sport + ' Front Office save ownership', () => {
  it('keeps an accepted round in the backup when a staged restore follows it', async () => {
    const locks = queuedLocks();
    const game = open(c);
    game.stage();
    game.play();
    const restore = runSaveKeeper();
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(game.key)));
    expect(get(game.key) === game.active).toBe(true);
    expect(settlePendingSaves()).toBe(false);

    await locks.grant();
    const accepted = get(game.key)!;
    expect(JSON.parse(accepted).league[c.period]).toBe(5);
    await locks.grant();
    await restore;
    expect(takeOutcome(c.path)).toMatchObject({ ok: true, kept: true });
    expect(get(game.key) === game.earlier).toBe(true);
    expect(game.copies().some(copy => copy === accepted)).toBe(true);
    expect(get('another-game')).toBe('unrelated bytes');
    expect(settlePendingSaves()).toBe(true);
  });

  it('refuses the queued round if a staged restore installs different bytes first', async () => {
    const locks = queuedLocks();
    const game = open(c);
    game.stage();
    const restore = runSaveKeeper();
    game.play();
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(game.key)));

    await locks.grant();
    await restore;
    let sourceWrites = 0;
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === game.key) sourceWrites++;
      set.call(this, key, bytes);
    });
    await locks.grant();
    expect(takeOutcome(c.path)).toMatchObject({ ok: true, kept: true });
    expect(game.view.getByText('This franchise changed in another tab. Reload to continue.')).toBeVisible();
    expect(sourceWrites).toBe(0);
    expect(get(game.key) === game.earlier).toBe(true);
    expect(game.copies().some(copy => copy === game.active)).toBe(true);
    expect(settlePendingSaves()).toBe(true);
  });

  it('holds and retries the exact round after a native lock refusal', async () => {
    const locks = queuedLocks();
    const game = open(c);
    game.play();
    await locks.grant(true);
    expect(get(game.key) === game.active).toBe(true);
    expect(game.view.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
    const draws = vi.mocked(Math.random).mock.calls.length;

    fireEvent.click(game.view.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(JSON.parse(get(game.key)!).league[c.period]).toBe(5);
    expect(vi.mocked(Math.random).mock.calls.length).toBe(draws);
    expect(game.view.queryByRole('alert')).toBeNull();
    expect(settlePendingSaves()).toBe(true);
  });
});
