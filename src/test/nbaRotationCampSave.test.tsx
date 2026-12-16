import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NbaMyCareerBoard from '@/components/nba-my-career/NbaMyCareerBoard';
import { UsSeasonCentreEntry } from '@/components/us-career/season/UsSeasonCentreEntry';
import { UsSeasonCentreOpen } from '@/components/us-career/season/UsSeasonCentreHost';
import { keyedRng } from '@/lib/keyedRng';
import { NBA_CAREER_SPORT as sport } from '@/lib/nbaCareerSport';
import { NBA_ROTATION_CAMP } from '@/lib/nbaRotationCamp';
import { careerSaveLockName } from '@/lib/careerSaveLock';
import { nbaCampSaveRevision } from '@/lib/nbaCampSaveRevision';

vi.mock('@/lib/nbaCampSaveRevision', () => ({ nbaCampSaveRevision: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordCompletion: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const nativeLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
let revision: number;
beforeEach(() => {
  revision = 0;
  vi.mocked(nbaCampSaveRevision).mockImplementation(async expected => {
    if (expected === undefined) return revision;
    return expected === revision ? ++revision : null;
  });
});
afterEach(() => {
  cleanup(); localStorage.clear(); vi.restoreAllMocks();
  if (nativeLocks) Object.defineProperty(navigator, 'locks', nativeLocks);
  else Reflect.deleteProperty(navigator, 'locks');
});

async function openPossession() {
  const career = sport.startCareer('Camp Guard', 'PG', sport.create.archetypes.PG[0], () => 0.5, null, 'now');
  Object.assign(career, { year: 2026, team: 'BOS', ovr: 74, role: 'backup' });
  expect(NBA_ROTATION_CAMP.open(career, 80, () => 0.5)).toBe(true);
  const before = JSON.stringify({ c: career, phase: 'season', teamQuality: 80, coach: null });
  localStorage.setItem(sport.saveKey, before);
  const screen = render(<MemoryRouter><NbaMyCareerBoard /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Resume rotation camp' }));
  await screen.findByRole('dialog');
  fireEvent.click(document.querySelector('[data-rotation-camp-choice="rim"]')!);
  return { screen, before, commit: () => fireEvent.click(document.querySelector('[data-rotation-camp-commit]')!) };
}

it('waits for the same physical lock as a Keeper restore before reserving its camp revision', async () => {
  const { screen, before, commit } = await openPossession();
  let release: (() => void) | undefined;
  const request = vi.fn((_name: string, _options: { mode: string }, write: () => unknown) =>
    new Promise(resolve => { release = () => resolve(write()); }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  const latest = JSON.parse(before);
  latest.c.name = 'Restored guard';
  const restored = JSON.stringify(latest);

  commit();
  expect(request).toHaveBeenCalledExactlyOnceWith(careerSaveLockName('/nba-my-career', sport.saveKey),
    { mode: 'exclusive' }, expect.any(Function));
  expect(localStorage.getItem(sport.saveKey)).toBe(before);
  expect(revision).toBe(0);
  localStorage.setItem(sport.saveKey, restored);
  await act(async () => { release!(); });
  expect(screen.getByRole('alertdialog')).toHaveTextContent('This career changed in another tab');
  expect(localStorage.getItem(sport.saveKey)).toBe(restored);
  expect(revision).toBe(0);
});

it('refuses an opposing camp action even if localStorage still returns the original career', async () => {
  const { screen, before, commit } = await openPossession();
  revision++;
  commit();
  await screen.findByText(/This career changed in another tab/);
  expect(localStorage.getItem(sport.saveKey)).toBe(before);
  expect(nbaCampSaveRevision).toHaveBeenCalledWith(0);
});

it.each([false, true])('checks the winning revision again on a refused write retry (peer advanced %s)', async moved => {
  const { screen, before, commit } = await openPossession();
  const put = Storage.prototype.setItem;
  const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === sport.saveKey) throw new DOMException('Full', 'QuotaExceededError');
    put.call(this, key, value);
  });
  commit();
  const retry = (await screen.findAllByRole('button', { name: 'Retry save', hidden: true })).at(-1)!;
  expect(localStorage.getItem(sport.saveKey)).toBe(before);
  denied.mockRestore();
  if (moved) revision++;
  fireEvent.click(retry);
  if (moved) {
    await screen.findByText(/This career changed in another tab/);
    expect(localStorage.getItem(sport.saveKey)).toBe(before);
  } else {
    await waitFor(() => expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.rotationCamp.picks).toEqual(['rim']));
  }
  expect(nbaCampSaveRevision).toHaveBeenCalledWith(1);
});

it.each([false, true])('only opens the season played by the queued Watch games press (won %s)', async won => {
  const career = sport.startCareer('My guard', 'PG', sport.create.archetypes.PG[0], keyedRng('watch'), null, 'now');
  const mine = structuredClone(career);
  sport.simSeason(mine, 80, keyedRng('my season'));
  const peer = { ...mine, name: 'Other tab' };
  const open = vi.fn();
  const screen = render(<UsSeasonCentreOpen.Provider value={{ ready: async () => true, open }}>
    <UsSeasonCentreEntry sport={sport} career={career} busy={false}
      onPlay={async () => { localStorage.setItem(sport.saveKey, JSON.stringify({ c: peer })); }}
      played={() => won ? mine : null} />
  </UsSeasonCentreOpen.Provider>);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Watch games/ })); });
  expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.seasons[0].year).toBe(career.year);
  expect(open).toHaveBeenCalledTimes(won ? 1 : 0);
  if (won) expect(open.mock.calls[0][0].career.name).toBe('My guard');
});
