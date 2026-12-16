/**
 * Round 964 review: the world editor through the real page, tile to career.
 *
 * The engine, the hook and the editor screen each had a test, and none of
 * them rendered the page. A reviewer dropped the edit from the page's
 * confirmClub call (the one line that hands the edit to the career) and every
 * gate stayed green, so the whole feature could vanish in a merge of that
 * line. The same gap covered the edited team list and the "board wants" line
 * on the team step.
 *
 * This walks the page the way a player does: today's era, the World editor
 * tile, Celtic swapped with Brentford, England, the Premier League, Celtic,
 * take the job, skip the dugout. The team step must list Celtic and not
 * Brentford, Celtic's board line must ask to stay up, and the career saved
 * at the end must carry the edit and play Celtic in the Premier League.
 * No request leaves the test: fetch is stubbed to refuse and is never called.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import ClubManager from '@/pages/ClubManager';
import BrokenSaveRestore, { SoccerTransferNoticeTarget } from '@/components/BrokenSaveRestore';
import { finishSeason, loadCareer, nationApplicationFor, nationOfferFor, registerLeagueOverrides, startCareer, trimCareer } from '@/lib/clubManager';
import { swapClubs } from '@/lib/clubManagerWorldEdit';
import { BROKEN_SAVE_MARK, SET_ASIDE_SLOT_KEY } from '@/lib/brokenSaveRecovery';
import { saveFence } from '@/lib/saveFence';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));

const SAVE_KEY = 'dukb-club-manager-save';
const realFetch = globalThis.fetch;
const fetchSpy = vi.fn(() => Promise.reject(new Error('no network in this test')));

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); fetchSpy.mockClear(); globalThis.fetch = fetchSpy as unknown as typeof fetch; });
afterEach(() => { cleanup(); registerLeagueOverrides(null); globalThis.fetch = realFetch; });

const click = (el: HTMLElement) => fireEvent.click(el.closest('button') ?? el);

it('shows an earned national application on Manager and keeps the club through a World Cup', async () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('manager-national-application'));
  const opening = startCareer('Arsenal', undefined, undefined, {
    name: 'Sam Calloway', nationality: 'Spain', background: 'analyst', style: 'gegenpress',
  });
  const experienced = { ...opening, season: 4,
    history: [1, 2, 3].map(season => ({ season, club: opening.clubName, position: 2, points: 89, trophies: [] })),
    careerStats: { ...opening.careerStats, played: 114, wins: 100, draws: 9, losses: 5 } };
  expect(nationApplicationFor(opening)).toBeNull();
  expect(nationOfferFor(experienced)).toBeNull();
  expect(nationApplicationFor(experienced)).toBe('Spain');
  localStorage.setItem(SAVE_KEY, JSON.stringify(trimCareer(experienced)));
  const mount = () => render(<MemoryRouter initialEntries={['/club-manager']}><ClubManager /></MemoryRouter>);
  const resume = async () => click(await screen.findByRole('button', { name: 'Resume Career' }));
  let view = mount();
  try {
    await resume();
    click(await screen.findByRole('button', { name: /Manager.*Apply to coach Spain/ }));
    click(await screen.findByRole('button', { name: 'Apply for the Spain job' }));
    await screen.findByText(/Spain manager/i);
    const accepted = loadCareer(localStorage.getItem(SAVE_KEY)!)!;
    expect(accepted).toMatchObject({ clubName: 'Arsenal', nationJob: { nation: 'Spain', since: 4, played: 0 } });

    view.unmount();
    saveFence.release(SAVE_KEY);
    const { state: reviewed } = finishSeason({ ...accepted, week: accepted.calendar.length });
    localStorage.setItem(SAVE_KEY, JSON.stringify(trimCareer(reviewed)));
    view = mount();
    await resume();
    await screen.findByRole('heading', { name: /Board verdict/ });
    const releaseExpiring = screen.queryByRole('button', { name: 'Let the rest go' });
    if (releaseExpiring) click(releaseExpiring);
    click(await screen.findByRole('button', { name: 'Continue to Season 5' }));
    await waitFor(() => expect(loadCareer(localStorage.getItem(SAVE_KEY)!)?.season).toBe(5));
    const after = loadCareer(localStorage.getItem(SAVE_KEY)!)!;
    const campaign = after.nationCampaign!;
    expect(after).toMatchObject({
      clubName: 'Arsenal',
      nationJob: { nation: 'Spain', played: 1, lastYear: 2030, lastResult: campaign.result },
      nationCampaign: { nation: 'Spain', name: 'World Cup', year: 2030 },
    });
    expect(campaign.result).toMatch(/^(Winner|Runner-up|Third place|Fourth place|Semi-final|Quarter-final|Round of (16|32)|Group Stage)$/);
    expect(campaign.groupTable.some(row => row.nation === 'Spain')).toBe(true);
    expect(campaign.matches.length).toBeGreaterThan(0);
    click(await screen.findByRole('button', { name: /Manager.*Spain manager/ }));
    expect(await screen.findByText(`Spain · World Cup 2030 · ${campaign.result}`)).toBeVisible();
    expect(fetchSpy).not.toHaveBeenCalled();
  } finally {
    view.unmount();
    saveFence.release(SAVE_KEY);
    random.mockRestore();
  }
}, 45000);

it('keeps both Club Manager recovery offers usable during setup and at Home', async () => {
  const homeBackup = `${SAVE_KEY}${BROKEN_SAVE_MARK}2026-11-20T09-00-00`;
  const setupBackup = `${SAVE_KEY}${BROKEN_SAVE_MARK}2026-11-21T09-00-00`;
  const bytes = (club: string) => JSON.stringify(trimCareer(startCareer(club)));
  const previous = bytes('Arsenal'), otherSlot = bytes('Brighton');
  localStorage.setItem(SAVE_KEY, bytes('Everton'));
  localStorage.setItem(homeBackup, previous);
  localStorage.setItem(setupBackup, otherSlot);
  localStorage.setItem(SET_ASIDE_SLOT_KEY, JSON.stringify({ [homeBackup]: 1, [setupBackup]: 2 }));

  function WithRecovery() {
    const [target, setTarget] = useState<HTMLDivElement | null>(null);
    return <SoccerTransferNoticeTarget.Provider value={setTarget}>
      <ClubManager />
      <BrokenSaveRestore pathname="/club-manager" transferTarget={target} />
    </SoccerTransferNoticeTarget.Provider>;
  }
  const checkOffer = async (spot: 'hub' | 'setup') => {
    const offer = await screen.findByRole('region', { name: 'Your kept aside save' });
    expect(offer.parentElement).toHaveAttribute('data-cm-save-notice', spot);
    expect(within(offer).getByRole('button', { name: 'Put that save back' })).toBeEnabled();
  };
  render(<MemoryRouter initialEntries={['/club-manager']}><WithRecovery /></MemoryRouter>);
  click(await screen.findByRole('button', { name: 'Resume Career' }));
  await screen.findByRole('button', { name: /Quick Sim/ });
  await checkOffer('hub');
  click(screen.getByTestId('cm-show-slots'));
  click(await within(await screen.findByTestId('cm-slot-2')).findByRole('button', { name: 'New manager' }));
  click((await screen.findAllByRole('button', { name: /2026/ }))[0]);
  click(await screen.findByText('England'));
  click((await screen.findAllByRole('button', { name: /Premier League/ }))[0]);
  click((await screen.findAllByRole('button', { name: /^Everton/ }))[0]);
  await checkOffer('setup');
  click(await screen.findByRole('button', { name: 'Take the job' }));
  await screen.findByRole('heading', { name: 'Who is in the dugout?' });
  await checkOffer('setup');

  click(screen.getByRole('button', { name: 'Everton' }));
  click(await screen.findByRole('button', { name: /Create your own club/ }));
  fireEvent.change(await screen.findByRole('textbox', { name: 'Club name' }), { target: { value: 'Oakford Town' } });
  await checkOffer('setup');
  click(screen.getByRole('button', { name: 'Found the club' }));
  await screen.findByRole('heading', { name: 'Who is in the dugout?' });
  await checkOffer('setup');
  expect(localStorage.getItem(homeBackup)).toBe(previous);
  expect(localStorage.getItem(setupBackup)).toBe(otherSlot);
}, 30000);

describe('Club Manager page: the world editor reaches the career', () => {
  it('starts Celtic in the Premier League after a swap made on the World editor tile', async () => {
    render(<MemoryRouter initialEntries={['/club-manager']}><ClubManager /></MemoryRouter>);

    /* Today's era, then the World editor tile on the nation step. */
    click((await screen.findAllByRole('button', { name: /2026/ }, { timeout: 30000 }))[0]);
    click(await screen.findByTestId('cm-world-editor-tile', {}, { timeout: 20000 }));

    /* The editor opens on Scotland, swapping into the Premier League. */
    click(await screen.findByLabelText('Move Celtic', {}, { timeout: 20000 }));
    click(await screen.findByLabelText('Swap Celtic with Brentford', {}, { timeout: 10000 }));
    click(await screen.findByText('Play this world (2 moved)', {}, { timeout: 10000 }));

    /* Back on the nations, the tile says the world is edited. */
    expect((await screen.findByTestId('cm-world-editor-tile', {}, { timeout: 10000 })).textContent).toMatch(/2 clubs moved/);
    click(await screen.findByText('England', {}, { timeout: 10000 }));
    click((await screen.findAllByRole('button', { name: /Premier League/ }, { timeout: 10000 }))[0]);

    /* The team step lists the edited Premier League, and the board judges
       Celtic against it. */
    const celtic = (await screen.findAllByRole('button', { name: /Celtic/ }, { timeout: 20000 }))[0];
    expect(screen.queryByRole('button', { name: /^Brentford/ })).toBe(null);
    expect(celtic.textContent).toMatch(/stay up|avoid relegation/i);
    click(celtic);
    click(await screen.findByText('Take the job', {}, { timeout: 10000 }));
    click(await screen.findByText('Skip: just manage', {}, { timeout: 20000 }));

    /* The career the page started carries the edit and plays it. */
    await waitFor(() => expect(localStorage.getItem(SAVE_KEY)).not.toBe(null), { timeout: 20000 });
    const save = JSON.parse(localStorage.getItem(SAVE_KEY)!);
    expect(save.clubName).toBe('Celtic');
    expect(save.leagueOverrides).toEqual(swapClubs(null, 'Celtic', 'Brentford'));
    expect([...save.leagueClubs].sort()).toEqual([...swapClubs(null, 'Celtic', 'Brentford')!.premier].sort());
    expect(fetchSpy).not.toHaveBeenCalled();
  }, 180000);
});
