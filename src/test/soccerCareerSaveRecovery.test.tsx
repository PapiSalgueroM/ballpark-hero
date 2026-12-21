import { Component, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { within } from '@testing-library/dom';
// Load the real lazy chunk during collection. On a cold worker, compilation
// alone could exhaust findByRole's wait before the contract button mounted.
import '@/components/soccer-career/SoccerOfferReview';

vi.mock('@/lib/completions', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
  getCurrentPlayerName: () => 'Save Tester',
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn(), loading: false }) }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('sonner', () => ({ toast: Object.assign(() => undefined, { success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = (): unknown => new Proxy(() => undefined, {
    get(_target, prop) {
      if (prop === 'then') return (ok: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
      if (typeof prop === 'symbol') return undefined;
      return () => chain();
    },
    apply() { return chain(); },
  });
  return {
    supabase: { from: () => chain(), rpc: () => chain(), functions: { invoke: async () => ({ data: null, error: null }) } },
    SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key',
  };
});
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/PostGameStats', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: ({ score }: { score: string }) => <p data-testid="share-score">{score}</p> }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthModal', () => ({ AuthModal: () => null }));
vi.mock('@/components/soccer-career/AppearanceBuilder', () => ({ default: () => null }));
vi.mock('@/components/soccer-career/PlayerAvatar', () => ({ default: () => null }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => <select value={value} onChange={e => onValueChange(e.target.value)}>{children}</select>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
  SelectGroup: ({ children }: any) => <>{children}</>,
  SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

import * as E from '@/lib/soccerCareerEngine';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { BrokenSaveRestore, SoccerTransferNoticeTarget } from '@/components/BrokenSaveRestore';
import { recordCompletion } from '@/lib/completions';
import { keyedRng } from '@/lib/keyedRng';
import { serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';
import SoccerCareer from '@/pages/SoccerCareer';

/* The page, its creator, actual engine and completion hook run here. Only
   network services, presentation-only children and select popups are stubbed. */
type Saved = Record<string, any>;
const KEY = 'soccerCareerSave';
const OTHER = 'nhl-front-office-save-v1';
const realRandom = Math.random;
const read = (): Saved => JSON.parse(localStorage.getItem(KEY)!);
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
function nativeCareer() {
  const stats = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 };
  return E.initCareer('Save Tester', 'England', 'CM', '2020-24', stats, 70, 2020, E.FALLBACK_CLUBS, null, 88);
}
function transferCareer(): E.CareerState {
  const offered = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS);
  const signed = E.acceptOffer(offered, offered.pendingOffers[0]);
  return { ...signed, phase: 'transfer_window', transferSituation: { type: 'no_interest' } };
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p>TEST: route crashed</p> : this.props.children; }
}
function SaveLocation() {
  const location = useLocation();
  return <output data-testid="save-location">{location.pathname + location.search}</output>;
}
function mount(raw: string | null, observeLocation = false) {
  if (raw !== null) localStorage.setItem(KEY, raw);
  localStorage.setItem(OTHER, 'unrelated progress');
  const writes = vi.spyOn(Storage.prototype, 'setItem');
  const removes = vi.spyOn(Storage.prototype, 'removeItem');
  const view = render(<HelmetProvider><MemoryRouter>{observeLocation && <SaveLocation />}<Boundary><SoccerCareer /></Boundary></MemoryRouter></HelmetProvider>);
  return { view, writes, removes };
}
function assertPlayable(view: ReturnType<typeof render>) {
  expect(view.queryByText('TEST: route crashed')).toBeNull();
  expect(view.queryByRole('alert')).toBeNull();
  expect(view.queryByText('Create Your Player')).toBeNull();
  expect(view.container.textContent).toContain('Save Tester');
}
function expectVersionedCopyOnly(raw: string) {
  const original = JSON.parse(raw) as E.CareerState;
  expect(localStorage.getItem(KEY)).toBe(serializeSoccerCareerSave(original, SOCCER_CAREER_SAVE_VERSION));
  const backups = backupKeysOf(routeSaveEntry('/soccer-career')!, localStorage);
  expect(backups.map(key => localStorage.getItem(key))).toEqual([raw]);
}
function pressNext(view: ReturnType<typeof render>) {
  const button = view.container.querySelector('[data-career-action-bar] button');
  expect(button).toBeInstanceOf(HTMLButtonElement);
  fireEvent.click(button!);
}
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks();
  Math.random = () => 0.52;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.scrollTo = () => undefined;
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Math.random = realRandom; });

function CareerWithSaveNotice() {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return <SoccerTransferNoticeTarget.Provider value={setTarget}>
    <SoccerCareer />
    <BrokenSaveRestore pathname="/soccer-career" transferTarget={target} />
  </SoccerTransferNoticeTarget.Provider>;
}

it('shows the retained save in the career content while keeping the season action available', () => {
  const career = { ...transferCareer(), phase: 'playing' as const, transferSituation: null };
  const retained = serializeSoccerCareerSave(nativeCareer());
  const backupKey = `${KEY}${BROKEN_SAVE_MARK}2026-12-16T08-00-00`;
  localStorage.setItem(KEY, serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION));
  localStorage.setItem(backupKey, retained);
  const view = render(<HelmetProvider><MemoryRouter><CareerWithSaveNotice /></MemoryRouter></HelmetProvider>);
  const notice = view.getByRole('region', { name: 'Your kept aside save' });
  const actionBar = view.container.querySelector<HTMLElement>('[data-career-action-bar="floating"]')!;
  expect(notice.parentElement).toHaveAttribute('data-career-save-notice');
  expect(within(actionBar).getByRole('button', { name: 'Next Season' })).toBeEnabled();
  const active = localStorage.getItem(KEY);
  fireEvent.click(within(notice).getByRole('button', { name: 'Leave it aside' }));
  expect(notice).not.toBeInTheDocument();
  expect(localStorage.getItem(KEY)).toBe(active);
  expect(localStorage.getItem(backupKey)).toBe(retained);
});

it('keeps recovery in the page when the action bar is inline so it cannot cover the phone', () => {
  const offers = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS);
  expect(offers.phase).toBe('contract_offer');
  const backupKey = `${KEY}${BROKEN_SAVE_MARK}2026-12-16T09-00-00`;
  const retained = serializeSoccerCareerSave(nativeCareer());
  const active = serializeSoccerCareerSave(offers, SOCCER_CAREER_SAVE_VERSION);
  localStorage.setItem(backupKey, retained);
  localStorage.setItem(KEY, active);
  const next = render(<HelmetProvider><MemoryRouter><CareerWithSaveNotice /></MemoryRouter></HelmetProvider>);
  expect(next.container.querySelector('[data-career-action-bar="inline"]')).toBeInTheDocument();
  const secondNotice = next.getByRole('region', { name: 'Your kept aside save' });
  expect(secondNotice.parentElement).toHaveAttribute('data-career-save-notice');
  expect(within(secondNotice).getByRole('button', { name: 'Put that save back' })).toBeEnabled();
  expect(localStorage.getItem(KEY)).toBe(active);
  expect(localStorage.getItem(backupKey)).toBe(retained);
});

it('chooses a development branch and next-season schedule on the career page, then restores both from storage', async () => {
  Math.random = keyedRng('development desk starting fixture');
  const academy = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS);
  const signed = E.acceptOffer(academy, academy.pendingOffers[0]);
  const first = { ...signed.seasons.at(-1)!, year: E.nextSeasonYear(signed), type: 'playing' as const,
    club: signed.currentClub, clubCountry: signed.currentClubCountry, clubTier: signed.currentClubTier,
    apps: 21, leagueApps: 18, rating: 7.2 };
  const raw = serializeSoccerCareerSave({ ...signed, phase: 'playing', seasons: [...signed.seasons, first] }, SOCCER_CAREER_SAVE_VERSION);
  const open = mount(raw).view;
  function developmentButton(container: HTMLElement) {
    const button = container.querySelector<HTMLButtonElement>('button[data-player-development]')!;
    expect(button).toBeVisible();
    expect(button).toHaveRole('button');
    expect(button).toHaveAccessibleName(/Player development/);
    return button;
  }
  fireEvent.click(developmentButton(open.container));
  const development = within(open.getByRole('dialog', { name: 'Player development' }));
  fireEvent.click(development.getByRole('button', { name: 'Choose Late runner' }));
  expect(development.getByRole('button', { name: 'Unlock Box-to-box midfielder' })).toBeDisabled();
  fireEvent.click(development.getByRole('button', { name: /Protect personal time/ }));
  expect(read().developmentTree).toEqual({ version: 1, branch: 'team', milestones: [first.year], schedule: { id: 'personal', year: first.year + 1 } });
  open.unmount();

  const restored = mount(null).view;
  const trigger = developmentButton(restored.container);
  expect(trigger).toHaveTextContent('Late runner · Protect personal time');
  fireEvent.click(trigger);
  const reopened = within(restored.getByRole('dialog', { name: 'Player development' }));
  expect(reopened.getByRole('button', { name: /Protect personal time/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(reopened.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(trigger).toHaveFocus());
});

describe('Soccer Career national selection uses the club season just played', () => {
  it.each([
    { name: 'breakthrough', seed: 2, lastRating: 5.8, lastGoals: 2, oldCaps: 0, earned: 2, debut: 2025, clubRating: 6.8, clubGoals: 15 },
    { name: 'decline', seed: 0, lastRating: 8.5, lastGoals: 30, oldCaps: 21, earned: 0, debut: 2021, clubRating: 6.5, clubGoals: 10 },
  ])('keeps the $name caps from Next Season after reopening', ({ seed, lastRating, lastGoals, oldCaps, earned, debut, clubRating, clubGoals }) => {
    const club = E.FALLBACK_CLUBS.find(row => row.name === 'Arsenal')!;
    const ovr = 79;
    const attrs = { pace: ovr, shooting: ovr, passing: ovr, dribbling: ovr, defending: ovr, physical: ovr, reflexes: ovr };
    Math.random = keyedRng('national selection save');
    const career = E.initCareer('Fixture Striker', 'France', 'ST', '2026', attrs, ovr, 2024, E.FALLBACK_CLUBS, null, ovr, null, null, club.name);
    const prior = { ...career.seasons[0], year: 2024, age: 25, club: club.name, clubCountry: club.country, clubTier: club.tier,
      type: 'playing' as const, apps: 33, leagueApps: 27, rating: lastRating, goals: lastGoals, ovr };
    Object.assign(career, {
      ...attrs, phase: 'playing', age: 25, overall: ovr, currentClub: club.name, contractYearsLeft: 4,
      currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league,
      internationalCareer: oldCaps > 0, startingOverall: ovr, seasons: [prior],
      intStats: { ...career.intStats, caps: oldCaps, goals: oldCaps ? 5 : 0, debutYear: oldCaps ? 2021 : null, debutAge: oldCaps ? 22 : null },
    });
    const { view } = mount(JSON.stringify(career));
    Math.random = keyedRng('selection profile ' + seed);
    fireEvent.click(view.getByRole('button', { name: 'Next Season' }));
    const saved = read();
    expect(saved.seasons.slice(0, -1)).toEqual([prior]);
    const played = saved.seasons.at(-1)!;
    expect(played).toMatchObject({ year: 2025, intApps: earned, rating: clubRating, goals: clubGoals });
    expect(saved.intStats).toMatchObject({
      caps: oldCaps + earned, debutYear: debut, goals: career.intStats.goals + played.intGoals,
      assists: career.intStats.assists + played.intAssists,
    });
    view.unmount();
    mount(localStorage.getItem(KEY));
    expect(read().seasons).toEqual(saved.seasons);
    expect(read().intStats).toEqual(saved.intStats);
  });
});

describe('Soccer Career actual save recovery', () => {
  it('restores current progress synchronously and advances the same career once', () => {
    const saved = copy(nativeCareer()); saved.netWorth = -4.25; saved.awards = [{ year: 2020, name: 'Simulation fixture award', emoji: 'T' }];
    const { view, removes } = mount(JSON.stringify(saved));
    assertPlayable(view);
    expect(read().seasons).toEqual(saved.seasons); expect(read().awards).toEqual(saved.awards);
    expect(read().netWorth).toBe(-4.25); expect(read().weeklyWage).toBe(saved.weeklyWage);
    expect(read().phase).toBe('youth'); expect(read().age).toBe(16);
    pressNext(view);
    expect(read().age).toBe(17); expect(read().seasons).toHaveLength(2);
    expect(read().seasons[1].year).toBe(2021); expect(read().playerName).toBe(saved.playerName);
    expect(removes).not.toHaveBeenCalled(); expect(localStorage.getItem(OTHER)).toBe('unrelated progress');
  });
  it('preserves supported older optional migrations without inventing the starting overall', () => {
    const saved: Saved = copy(nativeCareer());
    for (const key of ['primeType', 'loan', 'pendingLoanOffers', 'frozenOut', 'badSeasonStreak', 'startingOverall', 'physique', 'attrShape', 'money', 'phone', 'peakOverall', 'sponsorBonus', 'potentialEarned', 'eliteStreak', 'pendingTournament', 'lastTournament', 'intlHistory', 'personality', 'agentId', 'lifeFlags', 'appearance', 'phoneInbox', 'phoneUsedIds', 'karma']) delete saved[key];
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view);
    const restored = read();
    expect(restored.seasons).toEqual(saved.seasons); expect(restored.overall).toBe(70);
    expect(restored.loan).toBeNull(); expect(restored.frozenOut).toBe(0);
    expect(restored.physique).toEqual(E.repairCareer(copy(saved as E.CareerState)).physique);
    expect(restored).not.toHaveProperty('startingOverall'); expect(restored.money).toBeTruthy();
    pressNext(view);
    expect(read().age).toBe(17); expect(read().seasons).toHaveLength(2);
    expect(readSaveCompletion()).toEqual([]);
  });
  it('retains the older missing-summary migration into a playable season', () => {
    const saved = copy(nativeCareer()); saved.phase = 'season_summary'; saved.pendingSummary = null;
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view); expect(read().phase).toBe('playing');
    expect(view.container.querySelector('[data-career-action-bar] button')).toBeEnabled();
    expect(read().seasons).toEqual(saved.seasons);
  });
  it.each<[unknown, number, string]>([
    [null, 3, 'Stay at current club'],
    [undefined, 3, 'Stay at current club'],
    [{}, 3, 'Stay at current club'],
    [{ type: 'one_offer' }, 3, 'Stay at current club'],
    [{ type: 'dream_club', offer: { club: {} } }, 3, 'Stay at current club'],
    [{ type: 'request_result', offer: {} }, 3, 'Stay at current club'],
    [{ type: 'contract_expiry' }, 0, 'Renew at current club'],
    [null, 0, 'Renew at current club'],
    [undefined, 0, 'Renew at current club'],
  ])('offers a recovery choice for missing window details (%s, %s contract years)', (details, years, action) => {
    const saved = { ...transferCareer(), transferSituation: details, contractYearsLeft: years };
    const raw = JSON.stringify(saved);
    const { view } = mount(raw);
    assertPlayable(view);
    expectVersionedCopyOnly(raw);
    expect(view.queryByRole('button', { name: 'Next Season' })).toBeNull();
    expect(view.queryByRole('button', { name: /Request Transfer/i })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: action }));

    const recovered = read();
    expect(recovered).toMatchObject({
      phase: 'playing', age: saved.age, currentClub: saved.currentClub, seasons: saved.seasons,
      transferSituation: null, pendingOffers: [], pendingLoanOffers: null,
    });
    if (years > 0) {
      expect(recovered.contractYearsLeft).toBe(years);
      expect(recovered.weeklyWage).toBe(saved.weeklyWage);
    } else {
      expect(recovered.contractYearsLeft).toBeGreaterThan(0);
    }
    view.unmount();
    const reopened = mount(localStorage.getItem(KEY));
    expect(read()).toEqual(recovered);
    expect(reopened.view.queryByRole('button', { name: action })).toBeNull();
    fireEvent.click(reopened.view.getByRole('button', { name: 'Next Season' }));
    expect(read().seasons).toHaveLength(saved.seasons.length + 1);
    expect(read().age).toBe(saved.age + 1);
  });
  it('can sign the surviving contract in a saved bidding war', async () => {
    const offered = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS);
    const surviving = offered.pendingOffers[1];
    const saved = { ...transferCareer(), transferSituation: { type: 'bidding_war', offerB: surviving } };
    const raw = JSON.stringify(saved);
    const { view } = mount(raw);
    assertPlayable(view);
    expectVersionedCopyOnly(raw);
    fireEvent.click(await view.findByRole('button', { name: `Review contract with ${surviving.club.name}` }));
    fireEvent.click(within(view.getByRole('dialog')).getByRole('button', { name: 'Sign contract' }));
    expect(read()).toMatchObject({ phase: 'playing', currentClub: surviving.club.name, seasons: saved.seasons });
  });

  it('keeps a signed permanent transfer through reload and records the next season at the new club', async () => {
    const firstClub = E.stayAtClub(transferCareer());
    const played = E.advanceProSeason(firstClub, E.FALLBACK_CLUBS, true);
    expect(played.seasons.at(-1)).toMatchObject({ type: 'playing', club: firstClub.currentClub });

    const club = E.FALLBACK_CLUBS.find(row => row.name === 'Twente')!;
    expect(club.name).not.toBe(firstClub.currentClub);
    const offer: E.ContractOffer = { club, wage: 10_000, contractYears: 3, transferFee: 8 };
    const saved: E.CareerState = {
      ...played, agentId: 'shark', phase: 'transfer_window', pendingSummary: null, pendingNews: [],
      transferSituation: { type: 'one_offer', offer },
    };
    const pastSeasons = copy(saved.seasons);
    const raw = serializeSoccerCareerSave(saved, SOCCER_CAREER_SAVE_VERSION);
    const { view } = mount(raw);
    assertPlayable(view);
    const reviewName = `Review contract with ${club.name}`;
    fireEvent.click(await view.findByRole('button', { name: reviewName }));
    expect(localStorage.getItem(KEY)).toBe(raw);
    fireEvent.click(within(view.getByRole('dialog')).getByRole('button', { name: 'Sign contract' }));

    const signedRaw = localStorage.getItem(KEY);
    expect(read()).toMatchObject({
      phase: 'playing', currentClub: club.name, currentLeague: club.league,
      contractYearsLeft: 3, weeklyWage: 11_000, transferSituation: null, loan: null,
      agentFeesPaid: saved.agentFeesPaid + 0.64,
    });
    expect(read().seasons).toEqual(pastSeasons);

    view.unmount();
    const reopened = mount(null).view;
    expect(localStorage.getItem(KEY)).toBe(signedRaw);
    expect(reopened.queryByRole('button', { name: reviewName })).not.toBeInTheDocument();
    const actionBar = reopened.container.querySelector<HTMLElement>('[data-career-action-bar]')!;
    fireEvent.click(within(actionBar).getByRole('button', { name: 'Next Season' }));

    const advanced = read();
    expect(advanced).toMatchObject({ age: saved.age + 1, currentClub: club.name, contractYearsLeft: 2 });
    expect(advanced.seasons).toHaveLength(pastSeasons.length + 1);
    expect(advanced.seasons.slice(0, -1)).toEqual(pastSeasons);
    const newSeason = advanced.seasons.at(-1);
    expect(newSeason).toMatchObject({
      type: 'playing', club: club.name, year: pastSeasons.at(-1)!.year + 1,
    });
    expect(newSeason.apps).toBeGreaterThan(0);
    expect(newSeason.leagueApps).toBeGreaterThan(0);
    expect(newSeason.leagueApps).toBeLessThanOrEqual(newSeason.apps);
    expect(newSeason.rating).toBeGreaterThan(0);

    reopened.unmount();
    const completed = mount(null).view;
    assertPlayable(completed);
    expect(read()).toEqual(advanced);
  });

  it.each(['sale', 'loan'] as const)('acknowledges a damaged completed %s without executing it again', mode => {
    const career = transferCareer();
    const offered = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS).pendingOffers.find(o => o.club.name !== career.currentClub)!;
    const settled = E.completeClubVerdictMove({ ...career, transferSituation: {
      type: 'frozen_out', mode: mode === 'loan' ? 'loan_listed' : 'transfer_listed',
      reasons: ['Season review'], offers: [{ ...offered, isLoan: mode === 'loan', transferFee: mode === 'loan' ? 0 : 8 }],
    } });
    expect(settled.currentClub).toBe(offered.club.name);
    const saved = { ...settled, transferSituation: { type: 'club_move', mode, fromClub: career.currentClub } };
    const raw = JSON.stringify(saved);
    const { view } = mount(raw);
    assertPlayable(view);
    expectVersionedCopyOnly(raw);
    if (mode === 'sale') expect(view.getByText(/Transfer fee unavailable/)).toBeInTheDocument();
    fireEvent.click(view.getByRole('button', { name: 'Continue at ' + settled.currentClub + ' →' }));
    expect(read()).toMatchObject({ phase: 'playing', transferSituation: null, currentClub: settled.currentClub,
      weeklyWage: settled.weeklyWage, contractYearsLeft: settled.contractYearsLeft, loan: settled.loan,
      agentFeesPaid: settled.agentFeesPaid, events: settled.events, seasons: settled.seasons });
  });

  it('preserves the reserve penalty on a transfer listing with no readable offers', () => {
    const saved = { ...transferCareer(), transferSituation: { type: 'frozen_out', mode: 'transfer_listed' } };
    const raw = JSON.stringify(saved);
    const { view } = mount(raw);
    assertPlayable(view);
    expectVersionedCopyOnly(raw);
    expect(view.getByText(/Some offer details are missing/)).toBeInTheDocument();
    fireEvent.click(view.getByRole('button', { name: /Refuse to leave/ }));
    expect(read()).toMatchObject({ phase: 'playing', currentClub: saved.currentClub, weeklyWage: saved.weeklyWage,
      contractYearsLeft: saved.contractYearsLeft, frozenOut: 1, morale: Math.max(0, saved.morale - 10), seasons: saved.seasons });
  });

  it('retains the parent contract when a saved listing contains one readable loan', () => {
    const career = transferCareer();
    const buyer = E.FALLBACK_CLUBS.find(row => row.name !== career.currentClub)!;
    const saved = { ...career, transferSituation: { type: 'frozen_out', mode: 'loan_listed', reasons: [null, 'Season review'],
      offers: [null, { club: buyer, isLoan: true, contractYears: 1, wage: career.weeklyWage }] } };
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view);
    fireEvent.click(view.getByRole('button', { name: /Go on loan/ }));
    expect(read()).toMatchObject({ phase: 'playing', currentClub: buyer.name, loan: { parentClub: career.currentClub },
      weeklyWage: career.weeklyWage, contractYearsLeft: career.contractYearsLeft, agentFeesPaid: career.agentFeesPaid });
  });

  it('keeps the real free transfer when one released-player offer is damaged', async () => {
    const career = transferCareer();
    const offer = { ...E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS).pendingOffers.find(o => o.club.name !== career.currentClub)!, transferFee: 0 };
    const saved = { ...career, transferSituation: { type: 'frozen_out', mode: 'released', offers: [null, offer] } };
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view);
    expect(view.queryByRole('button', { name: /Refuse to leave|Open Career saves/ })).toBeNull();
    fireEvent.click(await view.findByRole('button', { name: 'Review contract with ' + offer.club.name }));
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    expect(read()).toMatchObject({ phase: 'playing', currentClub: offer.club.name, loan: null,
      contractYearsLeft: offer.contractYears, agentFeesPaid: career.agentFeesPaid, seasons: career.seasons });
  });

  it.each(['released', 'unreadable'])('opens career saves without renewing a damaged %s verdict', mode => {
    const career = transferCareer();
    const incomplete = { club: E.FALLBACK_CLUBS[0], isLoan: true, contractYears: 1, wage: 300, transferFee: 0 };
    const saved = { ...career, transferSituation: { type: 'frozen_out', mode, offers: [{}, incomplete] } };
    const { view } = mount(JSON.stringify(saved), true);
    assertPlayable(view);
    expect(view.queryByRole('button', { name: /Refuse to leave|Renew at current club|Sign contract/ })).toBeNull();
    const before = localStorage.getItem(KEY);
    expect(view.queryByRole('button', { name: /Go on loan/ })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'Open Career saves' }));
    expect(view.getByTestId('save-location')).toHaveTextContent('/soccer-career?view=saves');
    expect(localStorage.getItem(KEY)).toBe(before);
  });
  it('retains the healthy saved transfer window and its normal actions', () => {
    const raw = JSON.stringify(transferCareer());
    const { view } = mount(raw);
    assertPlayable(view);
    expectVersionedCopyOnly(raw);
    expect(view.getByText('No clubs have made an offer. Your club wants to keep you.')).toBeVisible();
    expect(view.getByRole('button', { name: /Stay and fight for place/ })).toBeEnabled();
    expect(view.getByRole('button', { name: /Request transfer/ })).toBeEnabled();
    expect(view.queryByText('Transfer details unavailable')).toBeNull();
  });
  it('restores a decided moral dilemma and keeps its consequence after Continue', () => {
    const saved = copy(nativeCareer()); saved.phase = 'moral_dilemma'; saved.pendingMoralDilemma = null;
    saved.events = ['Simulation fixture consequence']; saved.popularity = 41;
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view); expect(view.getByText('Decision Made')).toBeVisible();
    expect(view.getAllByText('Simulation fixture consequence')[0]).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: /Continue/ }));
    expect(read().phase).not.toBe('moral_dilemma'); expect(read().popularity).toBe(41);
  });
  it('restores serialized event choices without requiring lost function properties', () => {
    const saved = copy(nativeCareer());
    const event = E.MORAL_DILEMMAS.find(d => d.id === 'haunted_hotel')!;
    saved.phase = 'moral_dilemma'; saved.pendingMoralDilemma = copy(event);
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view);
    const choice = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('Sleep in the team bus'));
    expect(choice).toBeEnabled(); fireEvent.click(choice!);
    expect(read().pendingMoralDilemma).toBeNull(); expect(view.getByText('Decision Made')).toBeVisible();
  });
  it('rehydrates a serialized random event and applies its catalog outcome', () => {
    const saved = copy(nativeCareer());
    const event = E.getAllEvents(saved)[0]; saved.phase = 'random_events'; saved.pendingEvents = [copy(event)];
    expect(saved.pendingEvents[0].choices[0]).not.toHaveProperty('apply');
    const expected = E.applyEventChoice(copy(saved), 0, E.FALLBACK_CLUBS);
    const { view } = mount(JSON.stringify(saved)); assertPlayable(view);
    fireEvent.click(view.getByRole('button', { name: new RegExp(event.choices[0].label) }));
    const next = read();
    expect(next.lastEventId).toBe(event.id); expect(next.pendingEvents).toHaveLength(0);
    expect(next.phase).toBe(expected.phase); expect(next.overall).toBe(expected.overall);
    expect(next.morale).toBe(expected.morale); expect(next.netWorth).toBe(expected.netWorth);
    expect(next.events).toEqual(expected.events);
  });
  it('restores an older World Cup result without requiring a new tournament field', () => {
    const saved: Saved = copy(nativeCareer()); saved.phase = 'world_cup'; delete saved.pendingTournament;
    saved.pendingWorldCup = { year: 2022, nation: 'England', matches: [], playerApps: 3, playerGoals: 1, playerAssists: 2, playerAvgRating: 7.3, result: 'Group Stage', bestPlayer: false };
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view); expect(view.getByText('World Cup 2022')).toBeVisible();
    expect(read().pendingWorldCup).toEqual(saved.pendingWorldCup);
    fireEvent.click(view.getByRole('button', { name: /Continue/ }));
    expect(read().phase).not.toBe('world_cup');
  });
  for (const tail of ['manager', 'pundit', 'owner'] as const) it(`restores the current ${tail} tail with its own saved season history`, async () => {
    /* Round 1524: the owner tail is a lazy chunk the page awaits before the boardroom */
    if (tail === 'owner') await E.loadOwnerTail();
    const retired = E.manualRetire(nativeCareer());
    const saved = E.choosePostRetirement(retired, tail, E.FALLBACK_CLUBS);
    const { view } = mount(JSON.stringify(saved));
    assertPlayable(view); expect(read().phase).toBe(`${tail}_season`);
    expect(read()[`${tail}State`]).toEqual(copy(saved[`${tail}State`]));
  });
  it('restores a retired career on the first render and never records it again after reload', async () => {
    const retired = E.choosePostRetirement(E.manualRetire(nativeCareer()), 'retire', E.FALLBACK_CLUBS);
    const { view } = mount(JSON.stringify(retired));
    assertPlayable(view); expect(view.getByTestId('share-score')).toHaveTextContent(`${retired.legacy!.score}/100`);
    await act(async () => { await Promise.resolve(); });
    expect(readSaveCompletion()).toEqual([]);
    view.unmount();
    const second = mount(localStorage.getItem(KEY));
    assertPlayable(second.view); await act(async () => { await Promise.resolve(); });
    expect(readSaveCompletion()).toEqual([]); expect(read().seasons).toEqual(copy(retired.seasons));
  });
  it('records a newly finished ceremony once and does not replay it on the next mount', async () => {
    const ceremony = E.manualRetire(nativeCareer());
    const { view } = mount(JSON.stringify(ceremony)); assertPlayable(view);
    fireEvent.click(view.getByRole('button', { name: /Retire and Enjoy Life/ }));
    await act(async () => { await Promise.resolve(); });
    expect(readSaveCompletion()).toEqual([ceremony.legacy!.score]);
    view.unmount(); const next = mount(localStorage.getItem(KEY)); assertPlayable(next.view);
    await act(async () => { await Promise.resolve(); });
    expect(readSaveCompletion()).toEqual([ceremony.legacy!.score]);
  });

  const corrupt: [string, (saved: Saved) => void][] = [
    ['null seasons', s => { s.seasons = null; }],
    ['missing seasons', s => { delete s.seasons; }],
    ['empty seasons', s => { s.seasons = []; }],
    ['object seasons', s => { s.seasons = {}; }],
    ['null season entry', s => { s.seasons = [null]; }],
    ['text season rating', s => { s.seasons[0].rating = 'not a rating'; }],
    ['object event history', s => { s.events = {}; }],
    ['null pending events', s => { s.pendingEvents = null; }],
    ['null event entry', s => { s.pendingEvents = [null]; }],
    ['null event choices', s => { s.pendingEvents = [{ id: 5, title: 'Simulation fixture', description: 'Fixture', choices: null }]; s.phase = 'random_events'; }],
    ['null awards', s => { s.awards = null; }],
    ['null award entry', s => { s.awards = [null]; }],
    ['null properties', s => { s.properties = null; }],
    ['object investments', s => { s.investments = {}; }],
    ['null family', s => { s.family = null; }],
    ['null international stats', s => { s.intStats = null; }],
    ['object contract offers', s => { s.pendingOffers = {}; }],
    ['null news', s => { s.pendingNews = null; }],
    ['text market value', s => { s.marketValue = 'not a value'; }],
    ['unknown phase', s => { s.phase = 'missing-screen'; }],
    ['null manager history', s => { s.managerState = { seasonResults: null }; s.phase = 'manager_season'; }],
    ['null pundit predictions', s => { s.punditState = { predictions: null }; s.phase = 'pundit_season'; }],
    ['null owner history', s => { s.ownerState = { seasonResults: null }; s.phase = 'owner_season'; }],
  ];
  for (const [name, mutate] of corrupt) it(`rejects ${name} before render, retains raw bytes and deletes only its own key on request`, () => {
    const saved: Saved = copy(nativeCareer()); mutate(saved);
    const raw = JSON.stringify(saved), { view, writes, removes } = mount(raw);
    expect(view.queryByText('TEST: route crashed')).toBeNull();
    expect(view.getByText('Create Your Player')).toBeVisible(); expect(view.getByRole('alert')).toHaveTextContent("couldn't open this save");
    expect(localStorage.getItem(KEY)).toBe(raw); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: 'Delete unusable save' }));
    expect(localStorage.getItem(KEY)).toBeNull(); expect(removes.mock.calls).toEqual([[KEY]]);
    expect(view.queryByRole('alert')).toBeNull(); expect(view.getByText('Create Your Player')).toBeVisible();
    expect(localStorage.getItem(OTHER)).toBe('unrelated progress'); expect(readSaveCompletion()).toEqual([]);
  });
  for (const [name, raw] of [['malformed JSON', '{broken'], ['primitive JSON', 'false']] as const) it(`retains ${name} until explicit deletion`, () => {
    const { view, writes, removes } = mount(raw);
    expect(view.getByRole('alert')).toHaveTextContent("couldn't open this save");
    expect(localStorage.getItem(KEY)).toBe(raw); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: 'Delete unusable save' }));
    expect(localStorage.getItem(KEY)).toBeNull(); expect(localStorage.getItem(OTHER)).toBe('unrelated progress');
  });
  it('allows an explicit new career to replace damaged bytes without touching another save', () => {
    vi.useFakeTimers();
    const raw = JSON.stringify({ ...copy(nativeCareer()), seasons: null });
    const { view, writes, removes } = mount(raw);
    expect(view.getByRole('alert')).toBeVisible();
    fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: 'New Save Tester' } });
    const selectors = view.container.querySelectorAll('select');
    fireEvent.change(selectors[0], { target: { value: 'England' } });
    fireEvent.change(selectors[1], { target: { value: 'CM' } });
    fireEvent.change(selectors[2], { target: { value: '2020-24' } });
    fireEvent.click(view.getByRole('button', { name: /Generate Starting Potential/ }));
    act(() => { vi.advanceTimersByTime(3000); });
    expect(localStorage.getItem(KEY)).toBe(raw); expect(writes).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: /Begin Career/ }));
    expect(view.queryByRole('alert')).toBeNull(); expect(read().playerName).toBe('New Save Tester');
    expect(read().seasons).toHaveLength(1); expect(read().age).toBe(16); expect(read().phase).toBe('youth');
    expect(removes).not.toHaveBeenCalled(); expect(localStorage.getItem(OTHER)).toBe('unrelated progress');
  });
  it('opens a clean creator without a recovery warning when no save exists', () => {
    const { view, writes, removes } = mount(null);
    expect(view.getByText('Create Your Player')).toBeVisible(); expect(view.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull(); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
  });
});
function readSaveCompletion() {
  return vi.mocked(recordCompletion).mock.calls.filter(call => call[0] === '/soccer-career').map(call => call[1]);
}
