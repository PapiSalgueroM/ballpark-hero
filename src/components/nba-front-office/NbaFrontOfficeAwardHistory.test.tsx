import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from './NbaFrontOfficeBoard';
import { initNbaLeague, nbaOffseason, NBA_ROUNDS, runNbaPlayoffs, simRound } from '@/lib/nbaFrontOffice';
import { nbaCloseSeasonStats } from '@/lib/nbaSeasonStats';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const key = 'nba-front-office-save-v1';
const notice = 'Some saved award details could not be read.';

function completedSave() {
  const rng = keyedRng('nba front office saved award editions');
  const league = initNbaLeague(rng);
  const myTeam = 'BOS';
  const close = () => {
    for (let round = 1; round <= NBA_ROUNDS; round++) {
      league.round = round;
      simRound(league, myTeam, rng);
    }
    const postseason = runNbaPlayoffs(league, rng);
    league.champions.push({ season: league.season, team: postseason.champion });
    nbaCloseSeasonStats(league);
    return postseason;
  };
  close();
  nbaOffseason(league, rng);
  const postseason = close();
  return { league, myTeam, postseason: { ...postseason, gradeLine: 'Season closed', tax: null }, phase: 'recap',
    titles: league.champions.filter(row => row.team === myTeam).length, seasonsPlayed: 2, draftClass: null, picksLeft: 0 };
}

let original: ReturnType<typeof completedSave>;
beforeAll(() => { original = completedSave(); });
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('reopens genuine awards and a pre-awards save without modifying either record', async () => {
  expect(original.league.awards).toHaveLength(2);
  expect(original.league.awards?.[1].mvp?.ppg).toBeGreaterThan(0);
  for (const recorded of [true, false]) {
    const saved = structuredClone(original);
    if (!recorded) delete saved.league.awards;
    const bytes = JSON.stringify(saved);
    localStorage.setItem(key, bytes);
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockClear();
    const view = render(<NbaFrontOfficeBoard />);
    expect(await view.findByText(/^Finals: /)).toBeInTheDocument();
    expect(view.queryByText(notice)).toBeNull();
    if (recorded) expect(view.getByText('All-League First Team')).toBeVisible();
    else expect(view.getByText('No awards this season.')).toBeVisible();
    expect(writes).not.toHaveBeenCalled();
    expect(localStorage.getItem(key)).toBe(bytes);
    view.unmount();
  }
});

it.each(['null player', 'numeric-string scoring rate'])('keeps the recap and earlier award with a %s in the current award', async fault => {
  const saved = structuredClone(original);
  const award = saved.league.awards![1];
  expect(award.allLeague[0].id).toBeTruthy();
  expect(typeof award.mvp?.ppg).toBe('number');
  if (fault === 'null player') Reflect.set(award.allLeague, 0, null);
  else Reflect.set(award.mvp!, 'ppg', '999');
  const bytes = JSON.stringify(saved);
  expect(bytes).not.toBe(JSON.stringify(original));
  localStorage.setItem(key, bytes);
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockClear();
  const view = render(<NbaFrontOfficeBoard />);
  expect(await view.findByText(notice)).toBeVisible();
  expect(view.getByText(/^Finals: /)).toBeInTheDocument();
  expect(view.queryByText(/999 pts,/)).toBeNull();
  expect(writes).not.toHaveBeenCalled();
  expect(localStorage.getItem(key)).toBe(bytes);

  fireEvent.click(view.getByRole('button', { name: 'Go to the draft' }));
  await waitFor(() => {
    const next = JSON.parse(localStorage.getItem(key)!);
    expect(next.phase).toBe('draft');
    expect(next.league.awards).toEqual([original.league.awards![0]]);
    expect(next.postseason).toEqual(original.postseason);
    expect(next.league.champions).toEqual(original.league.champions);
  });
});
