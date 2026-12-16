import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NflBoard from '@/components/front-office/FrontOfficeBoard';
import MlbBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NhlBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { initLeague } from '@/lib/frontOffice';
import type { GmStaffBlock } from '@/lib/gmStaff';
import { initMlbLeague } from '@/lib/mlbFrontOffice';
import { mlbStaffOf, openMlbDesk } from '@/lib/mlbGmDesk';
import { nflStaffOf, openNflDesk } from '@/lib/nflGmDesk';
import { initNhlLeague } from '@/lib/nhlFrontOffice';
import { nhlStaffOf, openNhlDesk } from '@/lib/nhlGmDesk';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function appointBeforeSeason<P extends string>(staff: GmStaffBlock<P>, post: P, season: number) {
  const person = staff[post];
  if (!person) throw new Error(`The seeded ${post} seat must have a person.`);
  const incumbent = { ...person, level: 4, potential: 7, since: season - 1 };
  staff[post] = incumbent;
  return incumbent;
}

const cases = [
  { sport: 'NFL', Board: NflBoard, key: 'front-office-save-v1', post: 'oc', role: 'Offensive coordinator', start() {
    const league = initLeague(() => 0.52);
    league.week = 4;
    const myTeam = 'SEA';
    const gm = openNflDesk(league, myTeam);
    const person = appointBeforeSeason(nflStaffOf(gm, league, myTeam).block, 'oc', league.season);
    return { league, myTeam, gm, person };
  } },
  { sport: 'MLB', Board: MlbBoard, key: 'mlb-front-office-save-v1', post: 'pitching', role: 'Pitching coach', start() {
    const league = initMlbLeague(() => 0.52);
    league.round = 4;
    const myTeam = 'NYY';
    const gm = openMlbDesk(league, myTeam);
    const person = appointBeforeSeason(mlbStaffOf(gm, league, myTeam).block, 'pitching', league.season);
    return { league, myTeam, gm, person };
  } },
  { sport: 'NHL', Board: NhlBoard, key: 'nhl-front-office-save-v1', post: 'specialTeams', role: 'Special teams assistant', start() {
    const league = initNhlLeague(() => 0.52);
    league.round = 4;
    const myTeam = 'BOS';
    const gm = openNhlDesk(league, myTeam);
    const person = appointBeforeSeason(nhlStaffOf(gm, league, myTeam).block, 'specialTeams', league.season);
    return { league, myTeam, gm, person };
  } },
] as const;

it.each(cases)('opens and closes the saved $sport staff profile through its actual desk', async ({ Board, key, post, role, start }) => {
  const { person, ...saved } = start();
  const bytes = JSON.stringify({ ...saved, phase: 'hub', titles: 0, seasonsPlayed: 0 });
  localStorage.setItem(key, bytes);
  const writes = vi.spyOn(Storage.prototype, 'setItem');
  const view = render(<MemoryRouter><Board /></MemoryRouter>);
  fireEvent.click((await view.findByText('Staff', { exact: true })).closest('button')!);

  const tile = () => view.container.querySelector<HTMLButtonElement>(`[data-gm-staff-post="${post}"]`);
  const label = `${role}, ${person.name}, level 4 of 10, can reach 7`;
  expect(tile()).toHaveAttribute('aria-label', expect.stringContaining(label));
  fireEvent.click(tile()!);
  const profile = view.getByRole('group', { name: `${role}, ${person.name}` });
  expect(profile).toHaveTextContent('level 4/10, can reach 7');
  expect(profile).toHaveTextContent(`In post since ${person.since}`);
  fireEvent.click(view.getByRole('button', { name: 'Back to the staff' }));
  expect(profile).not.toBeInTheDocument();
  expect(tile()).toHaveAttribute('aria-label', expect.stringContaining(label));
  expect(within(tile()!).getByText(person.name)).toBeVisible();
  expect(localStorage.getItem(key) === bytes).toBe(true);
  expect(writes.mock.calls.some(([written]) => key === written)).toBe(false);
});
