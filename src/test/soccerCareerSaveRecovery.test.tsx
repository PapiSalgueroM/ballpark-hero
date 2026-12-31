import { Component, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { within } from '@testing-library/dom';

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

import { buildReportContext } from '@/lib/reportContext';
import { recoverEmptyDecision, soccerProgressReport } from '@/lib/soccerDecisionRecovery';
import { withAcademyCohortChoice } from '@/lib/soccerCareerAcademyCohort';
import * as E from '@/lib/soccerCareerEngine';
import { backupKeysOf, routeSaveEntry } from '@/lib/brokenSaveRecovery';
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

describe('Pending Soccer Career decisions', () => {
  const backups = () => backupKeysOf(routeSaveEntry('/soccer-career')!, localStorage).map(key => localStorage.getItem(key));
  function firstWindow(): E.CareerState {
    const stats = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 };
    const academy = E.initCareer('Save Tester', 'England', 'RW', '2010', stats, 70, 2010, E.FALLBACK_CLUBS, null, 88);
    const offers = E.advanceYouthYear(academy, E.FALLBACK_CLUBS);
    const signed = E.acceptOffer(offers, offers.pendingOffers[0]);
    const pro = E.advanceProSeason(signed, E.FALLBACK_CLUBS);
    return { ...pro, pendingSummary: null, phase: 'transfer_window', transferSituation: { type: 'no_interest' } };
  }

  it('keeps a 2012 transfer window playable beside broken optional loans without unlocking Next Season', () => {
    const career = firstWindow();
    const club = E.FALLBACK_CLUBS.find(c => c.name !== career.currentClub)!;
    const loan = { club, contractYears: 1, wage: career.weeklyWage, isLoan: true, transferFee: 0 };
    const raw = JSON.stringify({ ...career, pendingLoanOffers: [null, {}, loan], saveVersion: SOCCER_CAREER_SAVE_VERSION });
    const { view } = mount(raw);
    assertPlayable(view);
    expect(backups()).toEqual([raw]);
    expect(view.queryByRole('button', { name: /Next Season/ })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: /Review your choices/ }));
    expect(view.getByText('Choose your next step')).toHaveFocus();
    expect(read()).toMatchObject({ position: 'RW', age: 18, phase: 'transfer_window', pendingLoanOffers: [null, {}, loan] });
    expect(read().seasons).toHaveLength(3);
    expect(read().seasons[2].year).toBe(2012);
    fireEvent.click(view.getByRole('button', { name: /Go on loan/ }));
    expect(read()).toMatchObject({ phase: 'playing', loan: { parentClub: career.currentClub }, currentClub: club.name });
    expect(view.getByRole('button', { name: 'Next Season' })).toBeEnabled();
  });

  it('keeps a damaged non-list out of a transfer window, with a normal stay decision', () => {
    const raw = JSON.stringify({ ...transferCareer(), pendingLoanOffers: { length: 1 } });
    const { view } = mount(raw);
    expectVersionedCopyOnly(raw);
    expect(view.queryByRole('button', { name: /Go on loan/ })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: /Stay and fight/ }));
    expect(read().phase).toBe('playing');
  });

  it('requests replacement academy offers once, retaining the trial and requiring a signature after reload', async () => {
    const academy = { ...nativeCareer(), currentClub: 'Arsenal Youth', academyClubName: 'Arsenal' };
    const saved = E.advanceYouthYear(withAcademyCohortChoice(academy, E.FALLBACK_CLUBS, 'trial'), E.FALLBACK_CLUBS);
    const host = saved.seasons[1].academyCohort!.trialClub;
    const raw = JSON.stringify({ ...saved, pendingOffers: [] });
    const { view } = mount(raw);
    expect(backups()).toEqual([raw]);
    fireEvent.click(view.getByRole('button', { name: 'Request new offers' }));
    const rebuilt = read();
    expect(rebuilt).toMatchObject({ phase: 'contract_offer', age: 17, seasons: copy(saved.seasons) });
    expect(rebuilt.pendingOffers).toContainEqual(expect.objectContaining({ club: expect.objectContaining({ name: host }), contractYears: 1 }));
    expect(view.queryByRole('button', { name: 'Next Season' })).toBeNull();
    view.unmount();
    const restored = mount(localStorage.getItem(KEY)).view;
    expect(read().pendingOffers).toEqual(rebuilt.pendingOffers);
    expect(restored.queryByRole('button', { name: 'Request new offers' })).toBeNull();
    // The first mount starts the real review chunk, then closes while it
    // may still be loading. Flush that import before the role query. Polling
    // every accessible name on the offers page can starve the import itself.
    await act(async () => { await import('@/components/soccer-career/SoccerOfferReview'); });
    fireEvent.click(await restored.findByRole('button', { name: 'Review contract with ' + host }, { timeout: 10000 }));
    const review = restored.getByRole('dialog', { name: 'Review contract' });
    expect(review.querySelector('[data-offer-club]')).toHaveTextContent(host);
    fireEvent.click(within(review).getByRole('button', { name: 'Sign contract' }));
    expect(read()).toMatchObject({ phase: 'playing', age: 17, currentClub: host, contractYearsLeft: 1 });
  });

  it('opens the normal transfer decision for an empty event queue without replaying the season', () => {
    const career = firstWindow();
    const raw = JSON.stringify({ ...career, phase: 'random_events', transferSituation: null, saveVersion: SOCCER_CAREER_SAVE_VERSION });
    const { view } = mount(raw);
    expect(backups()).toEqual([raw]);
    fireEvent.click(view.getByRole('button', { name: 'Continue career' }));
    expect(read()).toMatchObject({ phase: 'transfer_window', age: 18, seasons: copy(career.seasons) });
    expect(read().transferSituation).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Next Season' })).toBeNull();
  });

  function appeal() {
    const career = { ...firstWindow(), pendingSuspensionMatches: 2, popularity: 60, badSeasonStreak: 1 };
    const catalog = E.getAllEvents(career);
    const cards = [catalog.find(row => row.id === 9)!, catalog.find(row => row.id === 8)!];
    const pending = E.applyEventChoice({ ...career, phase: 'random_events', pendingEvents: cards }, 1, E.FALLBACK_CLUBS);
    expect(pending.phase).toBe('red_card_appeal_result');
    return { ...pending, chanceWheel: { ...pending.chanceWheel!, seen: true }, pendingAppealResult: null };
  }

  it('uses the exact appeal draw, collects the ban once and resumes the next card after reload', () => {
    const career = appeal();
    const raw = serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION);
    const { view } = mount(raw);
    expect(backups()).toEqual([raw]);
    expect(view.getByText('Appeal result unavailable')).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: 'Continue career' }));
    expect(view.getByText('APPEAL REJECTED')).toBeVisible();
    expect(read()).toMatchObject({ pendingAppealResult: { success: false, banLength: 3 }, pendingSuspensionMatches: 2 });
    view.unmount();
    const { view: again } = mount(null);
    expect(again.queryByText('Appeal result unavailable')).toBeNull();
    fireEvent.click(again.getByRole('button', { name: 'Continue →' }));
    expect(read()).toMatchObject({ phase: 'random_events', pendingSuspensionMatches: 5, popularity: 55,
      pendingEvents: copy(career.pendingEvents), seasons: copy(career.seasons) });
    again.unmount();
    const { view: remaining } = mount(null);
    fireEvent.click(remaining.getByRole('button', { name: /Wear it with pride/ }));
    expect(read()).toMatchObject({ phase: 'transfer_window', pendingEvents: [], pendingSuspensionMatches: 5,
      popularity: 55, transferSituation: career.transferSituation, badSeasonStreak: 1, lastEventId: 8 });
    expect(read().events.filter((line: string) => line.includes('Appeal Rejected'))).toHaveLength(1);
    expect(backups()).toContain(raw);
  });

  it('keeps a recorded win and any earlier suspension without a second draw', () => {
    Math.random = () => 0.35;
    const career = appeal();
    Math.random = () => { throw new Error('attempted to reroll the decision'); };
    const restored = recoverEmptyDecision(career, E.FALLBACK_CLUBS);
    expect(restored.pendingAppealResult).toEqual({ success: true, banLength: 0 });
    expect(E.dismissAppealResult(restored, E.FALLBACK_CLUBS)).toMatchObject({
      pendingSuspensionMatches: 2, popularity: 60, phase: 'random_events', pendingEvents: career.pendingEvents,
    });
    const historical = { ...career, pendingAppealResult: { success: false, banLength: 4 } };
    expect(recoverEmptyDecision(historical, E.FALLBACK_CLUBS)).toBe(historical);
  });

  it('never fabricates a disciplinary result from an absent, inconsistent or unrelated receipt', () => {
    const career = appeal();
    Math.random = () => { throw new Error('attempted to reroll a card or club decision'); };
    for (const bad of [{ chanceWheel: undefined }, { chanceWheel: { ...career.chanceWheel, result: true } },
      { lastEventId: 8 }, { chanceWheel: { ...career.chanceWheel, title: 'Injury return' } }]) {
      const saved = { ...career, ...bad, pendingAppealResult: { success: false, banLength: NaN } };
      const resumed = recoverEmptyDecision(saved, E.FALLBACK_CLUBS);
      expect(resumed).toMatchObject({ phase: 'random_events', pendingAppealResult: null, pendingSuspensionMatches: 2,
        popularity: 60, events: career.events, pendingEvents: career.pendingEvents });
      const window = recoverEmptyDecision({ ...saved, pendingEvents: [] }, E.FALLBACK_CLUBS);
      expect(window).toMatchObject({ phase: 'transfer_window', transferSituation: career.transferSituation, badSeasonStreak: 1 });
    }
  });

  it('attaches just the current decision to either report when allowed and drops it on unmount', () => {
    const path = window.location.href;
    try {
      window.history.replaceState({}, '', '/soccer-career?slot=secret#private');
      const raw = serializeSoccerCareerSave({ ...appeal(), careerCopyName: 'Private save label' }, 1);
      const { view } = mount(raw);
      for (const source of ['game-report-button', 'footer-report-button'] as const) {
        const report = buildReportContext({}, source);
        expect(report.soccerProgress).toEqual({ phase: 'red_card_appeal_result', year: 2012, save: 'ready',
          clubsReady: true, queuedEvents: 1, firstOffers: 0, pendingMatch: false, recovery: 'Appeal result', appeal: 'recoverable' });
        expect(JSON.stringify(report)).not.toMatch(/Private save label|Save Tester|secret|rejected|banLength|Wear it with pride/i);
        expect(buildReportContext({}, source, false)).not.toHaveProperty('soccerProgress');
        expect(buildReportContext({}, source, true, 'club-manager')).not.toHaveProperty('soccerProgress');
      }
      fireEvent.click(view.getByRole('button', { name: 'Continue career' }));
      expect(buildReportContext().soccerProgress).toMatchObject({
        recovery: null, appeal: 'available', lastStep: 'recover',
      });
      fireEvent.click(view.getByRole('button', { name: 'Continue →' }));
      expect(buildReportContext().soccerProgress).toMatchObject({ phase: 'random_events', lastStep: 'appeal' });
      fireEvent.click(view.getByRole('button', { name: /Wear it with pride/ }));
      const before = localStorage.getItem(KEY);
      for (const source of ['game-report-button', 'footer-report-button'] as const) {
        const report = buildReportContext({}, source);
        expect(report.soccerProgress).toMatchObject({ phase: 'transfer_window', lastStep: 'event' });
        expect(JSON.stringify(report)).not.toMatch(/private|save tester|secret|rejected|banLength|wear it with pride|choice|eventId/i);
        expect(buildReportContext({}, source, false)).not.toHaveProperty('soccerProgress');
        expect(buildReportContext({}, source, true, 'club-manager')).not.toHaveProperty('soccerProgress');
      }
      expect(localStorage.getItem(KEY)).toEqual(before);
      expect(read()).not.toHaveProperty('lastStep');
      view.unmount();
      expect(buildReportContext()).not.toHaveProperty('soccerProgress');
      const fresh = mount(serializeSoccerCareerSave(firstWindow(), 1));
      expect(buildReportContext().soccerProgress).not.toHaveProperty('lastStep');
      fresh.view.unmount();
    } finally {
      window.history.replaceState({}, '', path);
    }
  });

  it('distinguishes a damaged loan list, a missing transfer window and a write warning', () => {
    const window = firstWindow();
    expect(soccerProgressReport(window, 'ready', true)).toMatchObject({ transfer: 'available', damagedLoans: false });
    const broken = { ...window, transferSituation: null, pendingLoanOffers: [null] };
    expect(soccerProgressReport(broken, 'write failed', false)).toMatchObject({
      transfer: 'missing', damagedLoans: true, save: 'write failed', clubsReady: false,
    });
  });

  it('uses ordinary report exits only for missing reports', () => {
    const career = firstWindow();
    const common = { ...career, transferSituation: null, pendingRivalryEvent: null, pendingWorldCup: null,
      pendingTournament: null, pendingNews: [], pendingBallonDor: null };
    for (const phase of ['newspaper', 'rivalry_event', 'world_cup'] as const) {
      const saved = { ...common, phase };
      const ordinary = phase === 'newspaper' ? E.dismissNewspaper : phase === 'world_cup' ? E.dismissWorldCup : E.dismissRivalryEvent;
      expect(recoverEmptyDecision(saved, E.FALLBACK_CLUBS)).toEqual(ordinary(copy(saved), E.FALLBACK_CLUBS));
    }
    const news = { ...common, phase: 'newspaper' as const, pendingNews: [{ headline: 'Final', body: 'Held', newspaper: 'Sports', type: 'positive' as const }] };
    expect(recoverEmptyDecision(news, E.FALLBACK_CLUBS)).toBe(news);
  });

  it('blocks screen recovery when a current-version backup cannot be verified', () => {
    const raw = JSON.stringify({ ...E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS), pendingOffers: [], saveVersion: SOCCER_CAREER_SAVE_VERSION });
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key !== KEY && value === raw) throw new Error('No space for a backup');
      write.call(this, key, value);
    });
    const { view } = mount(raw);
    expect(view.getByRole('alert')).toHaveTextContent('backup');
    expect(view.getByRole('button', { name: 'Request new offers' })).toBeDisabled();
    expect(localStorage.getItem(KEY)).toBe(raw);
  });

  it('cannot bypass a real event, contract or window and preserves any existing response', () => {
    const offered = E.advanceYouthYear(nativeCareer(), E.FALLBACK_CLUBS);
    const window = firstWindow();
    const events = { ...window, phase: 'random_events' as const, pendingEvents: [E.getAllEvents(window)[0]] };
    Math.random = () => { throw new Error('attempted to reroll a pending decision'); };
    for (const saved of [offered, window, events]) expect(recoverEmptyDecision(saved, E.FALLBACK_CLUBS)).toBe(saved);
    const resumed = recoverEmptyDecision({ ...events, pendingEvents: [] }, E.FALLBACK_CLUBS);
    expect(resumed.phase).toBe('transfer_window');
    expect(resumed.transferSituation).toBe(window.transferSituation);
  });

  it('explains owner recruitment, keeps the choice across reload and applies it only on Next Owner Season', async () => {
    await E.loadOwnerTail();
    const owner = E.choosePostRetirement({ ...E.manualRetire(nativeCareer()), netWorth: 500 }, 'owner', E.FALLBACK_CLUBS);
    const { view } = mount(JSON.stringify(owner));
    expect(view.getByRole('button', { name: 'Next Owner Season' })).toBeDisabled();
    const plan = await view.findByTestId('owner-plan', {}, { timeout: 10000 });
    fireEvent.click(within(plan).getByRole('button', { name: /Sign players/ }));
    expect(view.getByTestId('owner-plan')).toHaveTextContent('Press Next Owner Season to apply this budget');
    expect(read().ownerState).toMatchObject({ plan: 'squad', season: 0, seasonResults: [] });
    view.unmount();
    const restored = mount(localStorage.getItem(KEY)).view;
    const reloadedPlan = await restored.findByTestId('owner-plan', {}, { timeout: 10000 });
    expect(within(reloadedPlan).getByRole('button', { name: /Sign players/ })).toHaveAttribute('aria-pressed', 'true');
    await act(async () => { fireEvent.click(restored.getByRole('button', { name: 'Next Owner Season' })); });
    const settled = read().ownerState;
    expect(settled).toMatchObject({ season: 1, squad: 5, seasonResults: [{ plan: 'squad', income: expect.any(Number) }] });
    expect(restored.getByTestId('owner-panel')).toHaveTextContent('S1 · ' + owner.ownerState!.club + ' · Sign players');
    expect(restored.getByRole('button', { name: 'Next Owner Season' })).toBeDisabled();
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
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    expect(read()).toMatchObject({ phase: 'playing', currentClub: surviving.club.name, seasons: saved.seasons });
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

it('shows the confirmed club goals in the summary and record book after reloading a seeded senior season', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1793448000000);
  let seed = 8;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const clubs = E.FALLBACK_CLUBS;
  const stats = { pace: 79, shooting: 79, passing: 79, dribbling: 79, defending: 79, physical: 79, reflexes: 79 };
  const academy = E.initCareer('Goal consistency witness', 'England', 'CB', '2026', stats, 79, 2026, clubs, null, 90, null, null, 'Arsenal');
  const window = E.advanceYouthYear(academy, clubs, true);
  const offer = window.pendingOffers.find(item => item.isHomegrown)!;
  expect(offer.club.name).toBe('Arsenal');
  const career = E.advanceProSeason(E.acceptOffer(window, offer), clubs, true);
  expect(random).toHaveBeenCalledTimes(1589);
  expect(seed).toBe(2332699419);
  random.mockRestore();
  clock.mockRestore();
  const season = career.seasons.at(-1)!;
  expect(season).toMatchObject({ year: 2028, goals: 0, clubCupRun: { playerGoals: 3 } });

  const raw = serializeSoccerCareerSave({ ...career, phase: 'season_summary' }, 1);
  const { view } = mount(raw);
  const summary = view.getByRole('heading', { name: 'Season Summary' }).parentElement!.parentElement!;
  expect(within(summary).getByText('Goals', { exact: true }).parentElement).toHaveTextContent('3Goals');
  expect(view.getByRole('region', { name: 'Career timeline' })).toHaveTextContent('3G');
  const tally = view.container.querySelector('[data-career-recorded-stats]') as HTMLElement;
  const careerGoals = E.getCareerTotals(career.seasons).goals + 3;
  expect(within(tally).getByText('Goals', { exact: true }).parentElement).toHaveTextContent(`${careerGoals}Goals`);

  fireEvent.click(view.getByRole('button', { name: /Record book/ }));
  const book = within(await view.findByRole('dialog', { name: 'Your career record book' }, { timeout: 10000 }));
  const best = book.getByRole('button', { name: /Most goals/ });
  expect(best).toHaveTextContent('Most goals3');
  fireEvent.click(best);
  expect(book.getByText(/apps · 3 goals ·/)).toBeVisible();
  expect(read().seasons.at(-1)).toEqual(season);
});
