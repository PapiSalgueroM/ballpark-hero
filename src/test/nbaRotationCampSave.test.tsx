import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NbaMyCareerBoard from '@/components/nba-my-career/NbaMyCareerBoard';
import { NBA_CAREER_SPORT as sport } from '@/lib/nbaCareerSport';
import { NBA_ROTATION_CAMP } from '@/lib/nbaRotationCamp';
import { nbaCampSaveRevision } from '@/lib/nbaCampSaveRevision';

vi.mock('@/lib/nbaCampSaveRevision', () => ({ nbaCampSaveRevision: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordCompletion: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

let revision: number;
beforeEach(() => {
  revision = 0;
  vi.mocked(nbaCampSaveRevision).mockImplementation(async expected => {
    if (expected === undefined) return revision;
    return expected === revision ? ++revision : null;
  });
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

async function openPossession() {
  const career = sport.startCareer('Camp Guard', 'PG', sport.create.archetypes.PG[0], () => 0.5);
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
