import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ClubManagerContents } from '@/pages/ClubManager';
import NbaFrontOfficeBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import { startCareer } from '@/lib/clubManager';
import { SAVE_KEY as CLUB_SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { staffOf } from '@/lib/clubManagerStaff';
import { simulationStaffProfile } from '@/lib/simulationStaffProfile';
import { saveFence } from '@/lib/saveFence';
import { initNbaLeague } from '@/lib/nbaFrontOffice';
import { NBA_DESK_KEYS, nbaStaffOf, openNbaDesk } from '@/lib/nbaGmDesk';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(), getCurrentPlayerName: () => null,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/hooks/useRevealScroll', () => ({
  GAP: 8, topInset: () => 0, useRevealScroll: () => ({ current: null }),
}));

vi.setConfig({ testTimeout: 20000 });
const NBA_SAVE_KEY = 'nba-front-office-save-v1';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  saveFence.release(CLUB_SAVE_KEY);
});
afterEach(() => {
  cleanup();
  saveFence.release(CLUB_SAVE_KEY);
  vi.restoreAllMocks();
});

describe('staff profiles on saved management routes', () => {
  it('keeps the native rating and only shows an earlier valid appointment', () => {
    const person = { name: 'Ellis Morgan', level: 7, potential: 11 };
    expect(simulationStaffProfile({ ...person, since: 2021 }, 'Assistant', 12, 2026)).toEqual({
      ...person, role: 'Assistant', levelCap: 12, appointedSeason: 2021,
    });
    for (const since of [undefined, -1, 0, 1.25, 2026, 2027]) {
      expect(simulationStaffProfile({ ...person, since }, 'Assistant', 12, 2026)?.appointedSeason).toBeUndefined();
    }
    expect(simulationStaffProfile(null, 'Assistant', 12, 2026)).toBeNull();
  });

  it('accepts the fee for a recorded current appointment and omits contradictory data', () => {
    const person = { name: 'Ellis Morgan', level: 7, potential: 11, since: 2026 };
    for (const appointmentFee of [0, 2.2]) {
      expect(simulationStaffProfile({ ...person, appointmentFee }, 'Assistant', 12, 2026)).toMatchObject({
        appointedSeason: 2026, appointmentFee,
      });
    }
    for (const appointmentFee of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const profile = simulationStaffProfile({ ...person, appointmentFee }, 'Assistant', 12, 2026);
      expect(profile).not.toHaveProperty('appointmentFee');
      expect(profile).not.toHaveProperty('appointedSeason');
    }
    expect(simulationStaffProfile({ ...person, since: 2027, appointmentFee: 1 }, 'Assistant', 12, 2026))
      .not.toHaveProperty('appointmentFee');
  });

  it.each(['complete', 'legacy'] as const)('reads the Club Manager staff desk over a %s save without writing it', async kind => {
    const career = startCareer('Everton');
    career.season = 3;
    if (kind === 'complete') {
      const staff = staffOf(career);
      career.staff = {
        ...staff,
        attack: { ...staff.attack!, level: 6, potential: 8, since: 1 },
        scout: null,
      };
    } else {
      delete career.staff;
    }
    const attack = staffOf(career).attack!;
    localStorage.setItem(CLUB_SAVE_KEY, JSON.stringify(career));

    render(<MemoryRouter initialEntries={['/club-manager']}><ClubManagerContents /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Resume Career' }));
    const staffButton = (await screen.findByText('Staff', { exact: true })).closest('button')!;
    // The route already normalizes and persists careers when it loads them.
    // Opening Staff must leave that normalized save alone.
    const bytes = localStorage.getItem(CLUB_SAVE_KEY)!;
    expect(JSON.parse(bytes).staff.attack).toEqual(attack);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(staffButton);
    const post = await screen.findByRole('group', { name: 'Attack coach post' });
    expect(within(post).getByText(attack.name, { exact: false })).toBeVisible();
    expect(post).toHaveTextContent(`Attack coach · level ${attack.level}/10, can reach ${attack.potential}`);
    if (kind === 'complete') {
      expect(post).toHaveTextContent('In post since season 1');
      const scout = screen.getByRole('group', { name: 'Lead scout post' });
      expect(scout).toHaveTextContent('nobody');
      expect(scout).not.toHaveTextContent('In post since');
    } else {
      expect(post).not.toHaveTextContent('In post since');
    }
    expect(localStorage.getItem(CLUB_SAVE_KEY) === bytes).toBe(true);
    expect(writes.mock.calls.some(([key]) => key === CLUB_SAVE_KEY)).toBe(false);
  });

  it.each(['complete', 'legacy'] as const)('reads an NBA Front Office %s staff block from its regular desk', async kind => {
    let next = 7399;
    const league = initNbaLeague(() => {
      next = (next * 16807) % 2147483647;
      return (next - 1) / 2147483646;
    });
    league.round = 4;
    const team = 'BOS';
    const gm = openNbaDesk(league, team);
    const state = nbaStaffOf(gm, league, team);
    if (kind === 'complete') {
      state.block.development = { ...state.block.development!, level: 7, potential: 9, since: league.season - 1 };
      state.block.medical = null;
    } else {
      delete gm.blocks[NBA_DESK_KEYS.staff];
    }
    const coach = nbaStaffOf(gm, league, team).block.development!;
    const bytes = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, gm });
    localStorage.setItem(NBA_SAVE_KEY, bytes);
    const writes = vi.spyOn(Storage.prototype, 'setItem');

    render(<MemoryRouter initialEntries={['/nba-front-office']}><NbaFrontOfficeBoard /></MemoryRouter>);
    fireEvent.click((await screen.findByText('Staff', { exact: true })).closest('button')!);
    const tile = await screen.findByRole('button', { name: new RegExp(`^Player development coach, ${coach.name}, level ${coach.level} of 10`) });
    fireEvent.click(tile);
    const profile = screen.getByRole('group', { name: `Player development coach, ${coach.name}` });
    expect(profile).toHaveTextContent(`level ${coach.level}/10, can reach ${coach.potential}`);
    if (kind === 'complete') {
      expect(profile).toHaveTextContent(`In post since ${league.season - 1}`);
      fireEvent.click(screen.getByRole('button', { name: 'Back to the staff' }));
      expect(screen.getByRole('button', { name: 'Medical, Head athletic trainer, Nobody in post, find one' })).toBeVisible();
    } else {
      expect(profile).not.toHaveTextContent('In post since');
    }
    expect(localStorage.getItem(NBA_SAVE_KEY) === bytes).toBe(true);
    expect(writes.mock.calls.some(([key]) => key === NBA_SAVE_KEY)).toBe(false);
  });
});
