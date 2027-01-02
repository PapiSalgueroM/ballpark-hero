import fs from 'node:fs';
import type { PropsWithChildren } from 'react';
import path from 'node:path';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';

// Unrelated shell/transport seams follow the existing page save-retry test.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn(), loading: false }) }));
vi.mock('@/lib/completions', async original => ({ ...(await original<Record<string, unknown>>()),
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(), getCurrentPlayerName: () => 'Roll Tester' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('sonner', () => ({ toast: Object.assign(() => undefined, { success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn(), dismiss: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = (): unknown => new Proxy(() => undefined, {
    get(_target, prop) {
      if (prop === 'then') return (ok: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
      if (typeof prop === 'symbol') return undefined;
      return () => chain();
    }, apply() { return chain(); },
  });
  return { supabase: { from: () => chain(), rpc: () => chain(), functions: { invoke: async () => ({ data: null, error: null }) } },
    SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' };
});
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/PostGameStats', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthModal', () => ({ AuthModal: () => null }));
vi.mock('@/components/soccer-career/AppearanceBuilder', () => ({ default: () => null }));
vi.mock('@/components/soccer-career/PlayerAvatar', () => ({ default: () => null }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: PropsWithChildren<{
    value: string; onValueChange: (value: string) => void;
  }>) => <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
  // Native options in this fixture accept text only. The production Radix
  // menu also renders the flag and decorative spans beside each country.
  SelectContent: ({ children }: PropsWithChildren) => <>{children}</>, SelectItem: ({ value }: { value: string }) => <option value={value}>{value}</option>,
  SelectGroup: ({ children }: PropsWithChildren) => <>{children}</>, SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

import * as E from '@/lib/soccerCareerEngine';
import { attrTreeFor, defaultPhysique } from '@/lib/soccerCareerAttributes';
import { adjustClubsForYear } from '@/lib/careerEras';
import { isSoccerCareerSave, parseSoccerCareerSave } from '@/lib/soccerCareerSave';
import SoccerCareer, { getCreationSupport } from '@/pages/SoccerCareer';
import { SoccerCareerCreator } from '@/components/soccer-career/SoccerCareerCreator';
import { earlyAcademyRating } from '@/lib/soccerCareerYouth';

const KEY = 'soccerCareerSave', OTHER = 'creation-unrelated-save';
const raw: Record<string, unknown> = {};
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
function retain(name: string, value: unknown) {
  raw[name] = clone(value);
  if (!process.env.SC_CREATION_ROLL_RAW) return;
  const target = path.resolve(process.env.SC_CREATION_ROLL_RAW);
  fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, JSON.stringify(raw, null, 2) + '\n');
}
function saved(): E.CareerState | null {
  const bytes = localStorage.getItem(KEY); if (bytes === null) return null;
  const state = parseSoccerCareerSave(bytes); expect(isSoccerCareerSave(state)).toBe(true); return state as E.CareerState;
}
const mount = () => render(<HelmetProvider><MemoryRouter><SoccerCareer /></MemoryRouter></HelmetProvider>);
function prepare() {
  const view = mount();
  expect(view.getByText('Create Your Player')).toBeInTheDocument();
  fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Roll Tester' } });
  const selects = view.container.querySelectorAll('select'); expect(selects).toHaveLength(3);
  for (const [index, value] of ['England', 'ST', '2020-24'].entries()) fireEvent.change(selects[index], { target: { value } });
  expect(begin(view)).toBeDisabled(); expect(localStorage.getItem(KEY)).toBeNull();
  return view;
}
const begin = (view: ReturnType<typeof render>) => view.getByRole('button', { name: /Begin Career/ }) as HTMLButtonElement;
function position(view: ReturnType<typeof render>, value: string) {
  fireEvent.change(view.container.querySelectorAll('select')[1], { target: { value } });
  expect(view.container.querySelectorAll('select')[1]).toHaveValue(value);
}
function roll(view: ReturnType<typeof render>) {
  const button = view.getByRole('button', { name: /Generate Starting Potential|Roll again/ });
  expect(button).toBeEnabled(); fireEvent.click(button);
}
function settle() { act(() => { vi.advanceTimersByTime(1200); }); }
function preview(view: ReturnType<typeof render>, pos: string) {
  const heading = view.queryByRole('heading', { name: 'Starting Stats' }); if (!heading) return null;
  const card = heading.parentElement!.parentElement!;
  const stats = Object.fromEntries(attrTreeFor(pos).map(family => {
    const label = within(card).getByText(family.label, { exact: true });
    const row = label.parentElement!.parentElement!;
    return [family.key, Number(row.lastElementChild!.textContent)];
  }));
  return { overall: Number(heading.parentElement!.lastElementChild!.textContent), stats };
}
function snapshot(view: ReturnType<typeof render>, pos: string) {
  return { position: view.container.querySelectorAll('select')[1]?.value ?? null,
    creating: view.queryByText('Create Your Player') !== null,
    beginDisabled: view.queryByRole('button', { name: /Begin Career/ })?.hasAttribute('disabled') ?? null,
    preview: preview(view, pos), storage: Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])),
    draws: vi.mocked(Math.random).mock.results.map(result => result.value) };
}
function assertStarted(view: ReturnType<typeof render>, pos: string, shown: NonNullable<ReturnType<typeof preview>>) {
  const state = saved(); expect(state).not.toBeNull();
  expect(state!.germanMatchModel).toBe(1);
  expect(state!.frenchMatchModel).toBe(1);
  expect(state!.italianMatchModel).toBe(1);
  expect(state!.playerName).toBe('Roll Tester'); expect(state!.nationality).toBe('England'); expect(state!.position).toBe(pos);
  expect(state!.era).toBe('2020-24'); expect(state!.age).toBe(16); expect(state!.phase).toBe('youth');
  expect(state!.academyStartAge).toBeUndefined();
  expect(state!.startingOverall).toBe(shown.overall); expect(state!.overall).toBe(shown.overall);
  expect(E.calcOverall(state!, pos)).toBe(shown.overall);
  for (const [key, value] of Object.entries(shown.stats)) expect(state![key as keyof E.CareerState]).toBe(value);
  expect(state!.physique).toEqual(defaultPhysique(pos)); expect(state!.attrShape).toEqual({});
  expect(state!.potential).toBeGreaterThanOrEqual(state!.overall); expect(state!.potential).toBeLessThanOrEqual(99);
  expect(state!.seasons).toHaveLength(1); expect(state!.seasons[0].apps).toBe(0);
  expect(view.queryByText('Create Your Player')).toBeNull(); expect(localStorage.getItem(OTHER)).toBe('untouched');
  return state!;
}
beforeEach(() => {
  localStorage.clear(); localStorage.setItem(OTHER, 'untouched'); vi.clearAllMocks(); vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-16T12:00:00Z')); vi.spyOn(Math, 'random').mockReturnValue(0.52);
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); window.scrollTo = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Soccer Career creation roll belongs to its selected position', () => {
  it('plays the optional age-13 academy through saved youth internationals and a first professional contract', async () => {
    let view = prepare();
    roll(view);
    settle();
    const standard = preview(view, 'ST')!;
    const vote = view.getByRole('checkbox', { name: /Competitive Ballon d'Or voting/ });
    expect(vote).not.toBeChecked();
    fireEvent.click(vote);
    fireEvent.click(view.getByRole('checkbox', { name: /Start in the academy at 13/ }));
    const early = preview(view, 'ST')!;
    expect(early.overall).toBe(earlyAcademyRating(standard.overall));
    expect(early.stats.pace).toBe(earlyAcademyRating(standard.stats.pace));
    fireEvent.click(begin(view));
    expect(saved()).toMatchObject({ age: 13, academyStartAge: 13, phase: 'youth', overall: early.overall, weeklyWage: 0 });
    expect(E.calcOverall(saved()!, 'ST')).toBe(early.overall);
    for (const age of [14, 15, 16]) {
      expect(view.queryByRole('checkbox', { name: /Train with the first team/ })).toBeNull();
      fireEvent.click(view.getByRole('button', { name: /Next Year/ }));
      const state = saved()!;
      expect(state).toMatchObject({ age, phase: 'youth', pendingOffers: [] });
      expect(state.seasons[state.seasons.length - 1]).toMatchObject({ age, year: 2020 + age - 13, type: 'youth' });
    }
    const juniorCaps = saved()!.intStats.caps;
    fireEvent.click(view.getByRole('button', { name: 'Play U17 friendly' }));
    const firstYouthMatch = saved()!.youthInternationals![0];
    expect(saved().competitiveAwards).toBe(true);
    expect(firstYouthMatch).toMatchObject({ level: 'U17', age: 16, year: 2023 });
    expect(saved()!.intStats.caps).toBe(juniorCaps);
    view.unmount();
    view = mount();
    expect(view.getByText(/2023 · U17 friendly · Age 16/)).toBeVisible();
    expect(view.queryByRole('button', { name: 'Play U17 friendly' })).toBeNull();
    fireEvent.click(view.getByRole('checkbox', { name: /Train with the first team/ }));
    fireEvent.click(view.getByRole('button', { name: /Next Year/ }));
    const graduate = saved()!;
    expect(graduate).toMatchObject({ age: 17, phase: 'contract_offer' });
    const homegrown = graduate.pendingOffers.find(offer => offer.isHomegrown)!;
    expect(homegrown).toBeDefined();
    await act(async () => { await import('@/components/soccer-career/SoccerOfferReview'); });
    fireEvent.click(view.getByRole('button', { name: `Review contract with ${homegrown.club.name}` }));
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    const professional = saved()!;
    expect(professional).toMatchObject({ age: 17, phase: 'playing', weeklyWage: homegrown.wage, youthInternationals: [firstYouthMatch] });
    expect(professional.competitiveAwards).toBe(true);
    expect(professional.seasons.map(row => row.age)).toEqual([13, 14, 15, 16, 17]);
    expect(professional.seasons.slice(1, 4).every(row => row.apps > 0 && row.goals > 0)).toBe(true);
    expect(view.container.querySelector('[data-timeline-season="2021"]')).toBeVisible();
    const counted = professional.seasons.slice(4);
    expect(E.getCareerTotals(professional.seasons)).toEqual(E.getCareerTotals(counted));
    const displayedGoals = view.container.querySelector('[data-career-stat="Goals"]')?.firstElementChild;
    expect(displayedGoals?.textContent).toBe(String(counted[0].goals));

    // Play the first senior season in the real engine, then put the settled
    // year back on the hub to test the U20 selection alongside its saved U17.
    vi.mocked(Math.random).mockReturnValue(0.99);
    const firstTeam = E.advanceProSeason(professional, E.FALLBACK_CLUBS, true);
    expect(firstTeam.age).toBe(18);
    expect(firstTeam.seasons[firstTeam.seasons.length - 1].apps).toBeGreaterThanOrEqual(10);
    expect(E.calculateLegacy(firstTeam)).toEqual(E.calculateLegacy({ ...firstTeam, seasons: firstTeam.seasons.slice(4) }));
    const backAtClub = E.stayAtClub({ ...firstTeam, pendingNews: [], pendingSummary: null });
    view.unmount();
    localStorage.setItem(KEY, serializeSoccerCareerSave(backAtClub));
    view = mount();
    fireEvent.click(view.getByRole('button', { name: 'Play U20 friendly' }));
    expect(saved()!.intStats).toEqual(backAtClub.intStats);
    expect(saved()!.youthInternationals).toMatchObject([firstYouthMatch, { level: 'U20', age: 18, year: 2025 }]);
    expect(view.getByText(/2025 · U20 friendly · Age 18/)).toBeVisible();
  }, 20_000);

  it('finishes immediately with reduced motion and preserves the normal roll sequence', () => {
    const view = prepare();
    roll(view);
    settle();
    const normal = preview(view, 'ST');
    expect(normal).not.toBeNull();
    const draws = vi.mocked(Math.random).mock.calls.length;
    view.unmount();
    vi.mocked(Math.random).mockClear();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', addEventListener() {}, removeEventListener() {} }));
    const reduced = prepare();
    roll(reduced);
    expect(preview(reduced, 'ST')).toEqual(normal);
    expect(vi.mocked(Math.random)).toHaveBeenCalledTimes(draws);
    expect(begin(reduced)).toBeEnabled();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('recovers from a failed scout calculation and keeps an earlier valid roll', () => {
    const engine = getCreationSupport();
    const rollPotential = vi.spyOn(engine, 'rollPotential');
    const view = render(<MemoryRouter><SoccerCareerCreator initialSupport={engine} onBegin={vi.fn()} /></MemoryRouter>);
    fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Roll Tester' } });
    for (const [index, value] of ['England', 'ST', '2020-24'].entries()) {
      fireEvent.change(view.container.querySelectorAll('select')[index], { target: { value } });
    }
    rollPotential.mockReturnValueOnce(NaN);
    roll(view); settle();
    expect(view.getByRole('alert')).toHaveTextContent('Try rolling again');
    expect(begin(view)).toBeDisabled();
    roll(view); settle();
    const previous = preview(view, 'ST');
    expect(previous).not.toBeNull();
    rollPotential.mockImplementationOnce(() => { throw new Error('failed calculation'); });
    roll(view); settle();
    expect(preview(view, 'ST')).toEqual(previous);
    expect(begin(view)).toBeEnabled();
    expect(view.getByText(/^Roll 1\./)).toBeVisible();
    roll(view); settle();
    expect(view.queryByRole('alert')).toBeNull();
    expect(view.getByText(/^Roll 2\./)).toBeVisible();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps the keyboard target and ignores repeats while creation support loads', () => {
    const loadSupport = vi.fn(() => new Promise<never>(() => {}));
    const view = render(<MemoryRouter><SoccerCareerCreator onBegin={vi.fn()} loadSupport={loadSupport} /></MemoryRouter>);
    fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Roll Tester' } });
    const selects = view.container.querySelectorAll('select');
    for (const [index, value] of ['England', 'ST', '2020-24'].entries()) fireEvent.change(selects[index], { target: { value } });
    const generate = view.getByRole('button', { name: /Generate Starting Potential/ });
    generate.focus();
    fireEvent.click(generate);
    expect(generate).toHaveFocus();
    expect(generate).toHaveAttribute('aria-disabled', 'true');
    expect(generate).not.toBeDisabled();
    expect(view.getByRole('status')).toHaveTextContent('Loading clubs');
    fireEvent.click(generate);
    expect(loadSupport).toHaveBeenCalledTimes(1);
  });

  it('reserves the result areas only after a roll, and releases them on a load failure', async () => {
    let failSupport!: (error: Error) => void;
    const loadSupport = () => new Promise<never>((_resolve, reject) => { failSupport = reject; });
    const view = render(<MemoryRouter><SoccerCareerCreator onBegin={vi.fn()} loadSupport={loadSupport} /></MemoryRouter>);
    fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Roll Tester' } });
    for (const [index, value] of ['England', 'ST', '2020-24'].entries()) {
      fireEvent.change(view.container.querySelectorAll('select')[index], { target: { value } });
    }
    const card = view.getByRole('heading', { name: 'Starting Potential' }).parentElement!;
    expect(card).not.toHaveClass('min-h-[490px]');
    const generate = view.getByRole('button', { name: /Generate Starting Potential/ });
    generate.focus();
    fireEvent.click(generate);
    expect(card).toHaveClass('min-h-[490px]');
    expect(card.nextElementSibling).toHaveClass('min-h-[420px]');
    expect(card.nextElementSibling).toHaveAttribute('aria-hidden', 'true');
    expect(generate).toHaveFocus();

    await act(async () => { failSupport(new Error('Blocked for the fixture')); });
    expect(card).not.toHaveClass('min-h-[490px]');
    expect(card.nextElementSibling).not.toHaveClass('min-h-[420px]');
    expect(view.getByText("Couldn't load the clubs. Try generating again.")).toBeVisible();
    expect(generate).toHaveFocus();
    expect(begin(view)).toBeDisabled();
  });

  it('reopens generation after a stalled load and ignores its result when a new attempt is pending', async () => {
    const engine = getCreationSupport();
    const startRoll = vi.spyOn(engine, 'rollStartingOverall');
    let finishFirst!: (value: typeof engine) => void;
    let finishRetry!: (value: typeof engine) => void;
    const loadSupport = vi.fn()
      .mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { finishRetry = resolve; }));
    const onBegin = vi.fn();
    const view = render(<MemoryRouter><SoccerCareerCreator onBegin={onBegin} loadSupport={loadSupport} /></MemoryRouter>);
    const name = view.getByPlaceholderText('Enter your player name...');
    fireEvent.change(name, { target: { value: 'Roll Tester' } });
    for (const [index, value] of ['England', 'ST', '2020-24'].entries()) {
      fireEvent.change(view.container.querySelectorAll('select')[index], { target: { value } });
    }
    const generate = view.getByRole('button', { name: /Generate Starting Potential/ });
    generate.focus();
    fireEvent.click(generate);
    act(() => { vi.advanceTimersByTime(14_999); });
    expect(generate).toHaveAttribute('aria-disabled', 'true');
    expect(view.queryByRole('alert')).not.toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1); });
    expect(view.getByRole('alert')).toHaveTextContent('The clubs took too long to load.');
    expect(view.getByRole('button', { name: 'Reload page' })).toBeEnabled();
    expect(generate).not.toHaveAttribute('aria-disabled');
    expect(generate).toHaveFocus();
    expect(name).toHaveValue('Roll Tester');
    expect(view.container.querySelectorAll('select')[1]).toHaveValue('ST');
    expect(localStorage.getItem(KEY)).toBeNull();

    fireEvent.click(generate);
    await act(async () => { finishFirst(engine); });
    settle();
    expect(loadSupport).toHaveBeenCalledTimes(2);
    expect(view.getByRole('status')).toHaveTextContent('Loading clubs');
    expect(startRoll).not.toHaveBeenCalled();
    expect(begin(view)).toBeDisabled();

    await act(async () => { finishRetry(engine); });
    settle();
    expect(view.getByText(/^Roll 1\./)).toBeVisible();
    fireEvent.click(begin(view));
    expect(onBegin).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      playerName: 'Roll Tester', nationality: 'England', position: 'ST', era: '2020-24',
    }));
  });

  it('creation roll preservation: a fresh settled roll starts and saves the displayed player', () => {
    const view = prepare(); roll(view); settle(); const shown = preview(view, 'ST');
    expect(shown).not.toBeNull(); expect(begin(view)).toBeEnabled();
    const before = snapshot(view, 'ST'); fireEvent.click(begin(view));
    retain('fresh-start', { before, after: snapshot(view, 'ST'), saved: saved() });
    assertStarted(view, 'ST', shown!);

  });
  it('creation roll stale settled: changing position requires a new roll before Begin Career', () => {
    const view = prepare(); roll(view); settle(); expect(preview(view, 'ST')).not.toBeNull(); expect(begin(view)).toBeEnabled();
    const before = snapshot(view, 'ST'); position(view, 'GK');
    const switched = snapshot(view, 'GK'); fireEvent.click(begin(view));
    retain('settled-position-change', { before, switched, afterPress: snapshot(view, 'GK'), saved: saved() });
    expect(switched.beginDisabled === true, 'creation roll settled position leaves Begin Career enabled without a usable preview').toBe(true);
    expect(switched.preview).toBeNull(); expect(localStorage.getItem(KEY)).toBeNull(); expect(localStorage.getItem(OTHER)).toBe('untouched');
  });
  it('creation roll stale in-flight: a previous position roll cannot publish after the switch', () => {
    const view = prepare(); roll(view); act(() => { vi.advanceTimersByTime(300); });
    expect(preview(view, 'ST')).toBeNull(); expect(begin(view)).toBeDisabled();
    const before = snapshot(view, 'ST'); position(view, 'GK'); const switched = snapshot(view, 'GK'); settle();
    const settled = snapshot(view, 'GK'); fireEvent.click(begin(view));
    retain('in-flight-position-change', { before, switched, settled, afterPress: snapshot(view, 'GK'), saved: saved() });
    expect(settled.preview === null && settled.beginDisabled === true, 'creation roll in-flight position publishes an abandoned preview').toBe(true);
    expect(localStorage.getItem(KEY)).toBeNull(); expect(localStorage.getItem(OTHER)).toBe('untouched');
  });
  it('creation roll preservation: a new position reroll starts with its displayed stats', () => {
    const view = prepare(); roll(view); settle(); position(view, 'GK'); roll(view); settle();
    const shown = preview(view, 'GK'); expect(shown).not.toBeNull(); expect(begin(view)).toBeEnabled();
    const before = snapshot(view, 'GK'); fireEvent.click(begin(view));
    retain('new-position-start', { before, after: snapshot(view, 'GK'), saved: saved() });
    const state = assertStarted(view, 'GK', shown!); expect(state.reflexes).toBeGreaterThan(state.shooting);
  });
});

/* Round 1604 (report 3f014b97): the page half of "the academy shown is the
   academy you join". simSoccerAcademyPlacement proves initCareer honours a
   name it is handed; these drive the page itself, so a merge that stops
   handing the shown name to initCareer, stops reporting it up, or loses the
   redraw on a nationality or era change goes red here. Math.random is a
   seeded stream in these cases (the constant 0.52 above would make two
   independent draws agree and hide exactly that bug). */
const seeded = (seed: number) => {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6D2B79F5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
const SEEDS = [16041, 16042, 16043, 16044, 16045, 16046];
function placement(view: ReturnType<typeof render>) {
  const label = view.queryByText('Academy Placement'); if (!label) return null;
  const card = label.parentElement!;
  const row = [...card.querySelectorAll('div')].find(d => d.className.includes('font-bold') && / Youth$/.test(d.textContent!.trim()));
  const tier = card.textContent!.match(/Tier (\d)/);
  expect(row, 'the placement card names no club').toBeTruthy(); expect(tier, 'the placement card shows no tier').toBeTruthy();
  /* The row's own text only: FlagImg keeps a hidden emoji fallback in a span
     before the name for most nations (not England's). */
  const own = [...row!.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
  return { name: own.replace(/ Youth$/, ''), tier: Number(tier![1]) };
}
function fresh(seed: number) {
  cleanup(); localStorage.clear(); localStorage.setItem(OTHER, 'untouched');
  vi.mocked(Math.random).mockImplementation(seeded(seed));
  return prepare();
}
const yearList = (year: number) => new Map(adjustClubsForYear(E.FALLBACK_CLUBS, year).map(c => [c.name, c]));
function startedAt(view: ReturnType<typeof render>, shown: { name: string; tier: number }, why: string) {
  fireEvent.click(begin(view));
  const state = saved(); expect(state, `${why}: Begin Career started nothing`).not.toBeNull();
  expect(view.queryByText('Create Your Player')).toBeNull();
  expect(state!.academyClubName, `${why}: shown ${shown.name}, started at ${state!.academyClubName}`).toBe(shown.name);
  expect(state!.currentClub).toBe(`${shown.name} Youth`); expect(state!.currentClubTier).toBe(shown.tier);
  return state!;
}

describe('Soccer Career creation: the academy shown is the academy joined', () => {
  it('academy kept: a settled roll starts the career at the club under Academy Placement', () => {
    for (const seed of SEEDS) {
      const view = fresh(seed); roll(view); settle(); const shown = placement(view);
      expect(shown, `seed ${seed}: no placement after the roll`).not.toBeNull();
      const state = startedAt(view, shown!, `seed ${seed}`);
      expect(state.nationality).toBe('England'); expect(state.era).toBe('2020-24');
    }
  });
  it('academy kept: a nationality change after the roll re-reads the placement and starts there', () => {
    for (const seed of SEEDS) {
      const view = fresh(seed); roll(view); settle(); const before = placement(view)!;
      expect(E.FALLBACK_CLUBS.find(c => c.name === before.name)?.country, `seed ${seed}: England's roll`).toBe('England');
      fireEvent.change(view.container.querySelectorAll('select')[0], { target: { value: 'Brazil' } });
      const shown = placement(view)!;
      expect(E.FALLBACK_CLUBS.find(c => c.name === shown.name)?.country, `seed ${seed}: still showing ${shown.name} for a Brazilian`).toBe('Brazil');
      const state = startedAt(view, shown, `seed ${seed} Brazil`);
      expect(state.nationality).toBe('Brazil'); expect(state.currentClubCountry).toBe('Brazil');
    }
  });
  it('academy kept: an era change after the roll re-reads the placement for the new year and starts there', () => {
    /* USA, because no club of its in the pool existed in 1990: a placement
       left over from the 2020s, or one drawn from the unadjusted list, names
       a club the early 90s list does not have. */
    const in1990 = yearList(1990);
    for (const seed of SEEDS) {
      const view = fresh(seed);
      fireEvent.change(view.container.querySelectorAll('select')[0], { target: { value: 'USA' } });
      roll(view); settle(); expect(placement(view), `seed ${seed}: no placement after the roll`).not.toBeNull();
      fireEvent.change(view.container.querySelectorAll('select')[2], { target: { value: '1990-94' } });
      const shown = placement(view)!;
      expect(in1990.has(shown.name), `seed ${seed}: ${shown.name} is shown for 1990 but is not in the 1990 list`).toBe(true);
      expect(shown.tier, `seed ${seed}: ${shown.name} shows the wrong tier for 1990`).toBe(in1990.get(shown.name)!.tier);
      const state = startedAt(view, shown, `seed ${seed} 1990`);
      expect(state.era).toBe('1990-94'); expect(state.nationality).toBe('USA');
    }
  });
  it('academy kept: Begin Career waits while Roll again is rolling, then starts at the new placement', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const view = fresh(seed); roll(view); settle(); expect(placement(view)).not.toBeNull(); expect(begin(view)).toBeEnabled();
      roll(view); act(() => { vi.advanceTimersByTime(300); });
      expect(placement(view), `seed ${seed}: a placement shows mid roll`).toBeNull();
      expect(begin(view), `seed ${seed}: Begin Career is live mid roll, so it would start at a club nobody was shown`).toBeDisabled();
      settle(); const shown = placement(view)!; expect(begin(view)).toBeEnabled();
      startedAt(view, shown, `seed ${seed} reroll`);
    }
  });
});


import { serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const RATING98_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes'] as const;
const rating98Skills = (state: E.CareerState) => Object.fromEntries(RATING98_KEYS.map(key => [key, state[key]]));
function rating98Roundtrip(state: E.CareerState): E.CareerState {
  const restored = parseSoccerCareerSave(serializeSoccerCareerSave(state));
  expect(isSoccerCareerSave(restored), 'SC_RATING98_CODEC_VALID').toBe(true);
  expect(restored, 'SC_RATING98_CODEC_COMPLETE').toEqual(clone(state));
  return restored as E.CareerState;
}
function rating98Display(state: E.CareerState) {
  cleanup();
  localStorage.setItem(KEY, serializeSoccerCareerSave(state));
  const view = mount();
  const label = view.getByText('OVR', { exact: true });
  return { displayed: Number(label.previousElementSibling!.textContent), saved: saved()! };
}
function rating98Neutral(state: E.CareerState) {
  const catalog = E.getAllEvents(state);
  const neutral = catalog.find(event => event.id === 1)!;
  const sentinel = catalog.find(event => event.id === 2)!;
  expect(neutral.choices[1].label).toBe('Stay humble');
  expect(sentinel).toBeDefined();
  // A declared catalog-queue fixture, not a claim this card arose naturally.
  const prepared = rating98Roundtrip({ ...clone(state), phase: 'random_events', pendingEvents: [neutral, sentinel] });
  const after = E.applyEventChoice(clone(prepared), 1, E.FALLBACK_CLUBS);
  expect(rating98Skills(after), 'SC_RATING98_NEUTRAL_SKILLS').toEqual(rating98Skills(prepared));
  expect(after.morale).toBe(Math.min(100, prepared.morale + 10));
  expect(after.lastEventId).toBe(1);
  expect(after.pendingEvents.map(event => event.id)).toEqual([2]);
  expect(after.phase).toBe('random_events');
  return { prepared, after };
}
function rating98Guard(age: number): E.CareerState {
  const uniform = Object.fromEntries(RATING98_KEYS.map(key => [key, 98])) as Pick<E.CareerState, typeof RATING98_KEYS[number]>;
  const initial = E.initCareer('Rating guard', 'England', 'ST', '2020-24', uniform, 98, 2020, E.FALLBACK_CLUBS, undefined, 99);
  const youth = E.advanceYouthYear(initial, E.FALLBACK_CLUBS);
  expect(youth.pendingOffers.length, 'SC_RATING98_GUARD_REAL_OFFER').toBeGreaterThan(0);
  const signed = E.acceptOffer(youth, youth.pendingOffers[0]);
  // Controlled age and uniform skills isolate named costs, not a replay of the report.
  return {
    ...signed, ...uniform, age, overall: 98, peakOverall: 98, potential: 99, potentialEarned: 0,
    primeType: 'normal', phase: 'playing', retirementSuggested: true,
    purchasedItems: [], statBoostNextSeason: {}, socialMediaFocusBoost: false,
    corruptionHeat: 0, dirtyMoney: 0, prisonSeasons: 0, pedActive: false, pedSeasonsRemaining: 0,
    seasons: signed.seasons.map((row, index) => index === signed.seasons.length - 1
      ? { ...row, age, year: 2020 + age - 16 } : row),
  };
}
function rating98CostObservation(name: string, input: E.CareerState, after: E.CareerState) {
  const draws = vi.mocked(Math.random).mock.results.map(result => result.value);
  const restored = rating98Roundtrip(after);
  const current = rating98Display(restored);
  const derived = E.calcOverall(restored, restored.position);
  retain(name, { condition: 'Controlled named-cost fixture; not the reported player or a 23-point reproduction',
    before: input, after: restored, skills: rating98Skills(restored), derivedOverall: derived, draws,
    displayedOverall: current.displayed, savedOverall: current.saved.overall,
    storedOverallMatchesSkills: restored.overall === derived });
  return { restored, derived, ...current };
}

describe('Soccer Career rating98 diagnostic', () => {
  it('keeps a mismatched saved rating through a morale-only choice and explains the gap on demand', () => {
    const legacy = rating98Guard(23);
    for (const key of RATING98_KEYS) legacy[key] = 75;
    const { after } = rating98Neutral(legacy);
    expect(after.overall).toBe(98);
    expect(E.calcOverall(after, after.position)).toBe(75);
    localStorage.setItem(KEY, serializeSoccerCareerSave({ ...after, phase: 'playing', pendingEvents: [] }));
    const view = mount();
    const bytes = localStorage.getItem(KEY);
    fireEvent.click(view.getByRole('button', { name: /Saved OVR 98.*Skills give 75/ }));
    const panel = within(view.getByRole('region', { name: 'Overall breakdown' }));
    expect(panel.getByText(/This save shows 98/)).toBeVisible();
    fireEvent.change(panel.getByLabelText('Skill to train'), { target: { value: 'pace' } });
    expect(panel.getByRole('status')).toHaveTextContent('Pace 75 → 77');
    fireEvent.click(panel.getByRole('button', { name: '50 to 79' }));
    expect(panel.getByRole('status')).toHaveTextContent('Pace 75 → 76');
    fireEvent.click(view.getByRole('button', { name: 'Overall breakdown, 98 OVR' }));
    expect(localStorage.getItem(KEY)).toBe(bytes);
    expect(saved()?.overall).toBe(98);
  });

  it('recalculates after a choice that actually improves the player', () => {
    const state = rating98Guard(23);
    for (const key of RATING98_KEYS) state[key] = 75;
    state.overall = 75;
    const events = E.getAllEvents(state);
    const next = E.applyEventChoice({ ...state, phase: 'random_events',
      pendingEvents: [events.find(e => e.id === 3)!, events.find(e => e.id === 2)!] }, 0, E.FALLBACK_CLUBS);
    expect(next.defending).toBe(77);
    expect(next.physical).toBe(77);
    expect(next.overall).toBe(76);
    expect(next.overall).toBe(E.calcOverall(next, next.position));
  });
  it('lets the creator set a ceiling and starts a save with the number shown', async () => {
    const view = prepare();
    roll(view); settle();
    await import('@/components/soccer-career/SoccerCareerBuildEditor');
    await act(async () => { fireEvent.click(view.getByRole('button', { name: /Customize your build/i })); });
    const overall = view.getByRole('textbox', { name: /^Starting overall$/ });
    fireEvent.change(overall, { target: { value: '7' } });
    expect(overall).toHaveValue('7');
    fireEvent.change(overall, { target: { value: '72' } }); fireEvent.blur(overall);
    const ceiling = view.getByRole('textbox', { name: /^Starting growth ceiling$/ });
    fireEvent.change(ceiling, { target: { value: '45' } }); fireEvent.blur(ceiling);
    expect(ceiling).toHaveValue('74');
    fireEvent.change(ceiling, { target: { value: '8' } });
    expect(ceiling).toHaveValue('8');
    fireEvent.change(ceiling, { target: { value: '88' } }); fireEvent.blur(ceiling);
    expect(ceiling).toHaveValue('88');
    expect(Number(view.getByText('Room to grow', { exact: true }).parentElement!.lastElementChild!.textContent)).toBe(16);
    fireEvent.click(view.getByRole('button', { name: /Lock in build/i }));
    const shown = preview(view, 'ST')!;
    expect(shown.overall).toBe(72);
    expect(view.getByText(/88 ceiling/)).toBeVisible();
    fireEvent.click(begin(view));
    const created = assertStarted(view, 'ST', shown);
    expect(created.potential).toBe(88);
    expect(rating98Roundtrip(created).potential).toBe(88);
  });

  it.each(['ST', 'GK'])('rating98 diagnostic actual %s editor, save, neutral choice and first healthy year agree', async pos => {
    const view = prepare();
    if (pos !== 'ST') position(view, pos);
    roll(view); settle();
    // Warm the real lazy module, then enter it through its actual page button.
    await import('@/components/soccer-career/SoccerCareerBuildEditor');
    await act(async () => { fireEvent.click(view.getByRole('button', { name: /Customize your build/i })); });
    const input = view.getByRole('textbox', { name: /^Starting overall$/ });
    fireEvent.change(input, { target: { value: '98' } }); fireEvent.blur(input);
    expect(input).toHaveValue('98');
    expect(Number(view.getByText('Starting overall', { exact: true }).parentElement!.lastElementChild!.textContent)).toBe(98);
    expect(Number(view.getByText('Room to grow', { exact: true }).parentElement!.lastElementChild!.textContent)).toBe(1);
    fireEvent.click(view.getByRole('button', { name: /Lock in build/i }));
    const shown = preview(view, pos)!;
    expect(shown.overall, 'SC_RATING98_EDITOR_PREVIEW').toBe(98);
    fireEvent.click(begin(view));
    const created = assertStarted(view, pos, shown);
    retain('rating98-' + pos + '-created', { shown, created, derivedOverall: E.calcOverall(created, pos) });
    expect(E.calcOverall(created, pos), 'SC_RATING98_CREATED_SKILLS').toBe(98);
    expect(Number(view.getByText('OVR', { exact: true }).previousElementSibling!.textContent)).toBe(98);
    expect(created.potential).toBe(99);
    expect(E.effectivePotential(created) - created.overall).toBe(1);
    const decoded = rating98Roundtrip(created);
    const neutral = rating98Neutral(decoded);
    retain('rating98-' + pos + '-neutral', neutral);
    expect(neutral.after.overall, 'SC_RATING98_NEUTRAL_OVR').toBe(98);
    vi.mocked(Math.random).mockReturnValue(0.99);
    const youth = E.advanceYouthYear(clone(decoded), E.FALLBACK_CLUBS);
    expect(youth.age).toBe(17);
    expect(youth.pendingOffers.length).toBeGreaterThan(0);
    for (const key of RATING98_KEYS) expect(youth[key], key).toBeGreaterThanOrEqual(decoded[key]);
    const signed = E.acceptOffer(youth, youth.pendingOffers[0]);
    const senior = E.advanceProSeason(clone(signed), E.FALLBACK_CLUBS);
    const row = senior.seasons[senior.seasons.length - 1];
    const current = rating98Display(rating98Roundtrip(senior));
    retain('rating98-' + pos + '-healthy-year', { condition: 'Constant .99 controls a healthy first senior year; not a natural injury-rate claim',
      decoded, youth, signed, senior, row, draws: vi.mocked(Math.random).mock.results.map(result => result.value), displayedOverall: current.displayed, savedOverall: current.saved.overall });
    expect(row.type).toBe('playing'); expect(row.apps).toBeGreaterThan(0); expect(row.injurySevere).not.toBe(true);
    expect(senior.age).toBe(18);
    expect(senior.overall).toBe(E.calcOverall(senior, pos));
    expect(senior.overall).toBeGreaterThanOrEqual(98); expect(senior.overall).toBeLessThanOrEqual(99);
    expect(current.displayed).toBe(senior.overall); expect(current.saved.overall).toBe(senior.overall);
  });

  it('rating98 diagnostic legitimate old-age skill loss stays in stored and displayed overall', () => {
    const before = rating98Guard(39);
    expect(E.calcOverall(before, 'ST')).toBe(98);
    vi.mocked(Math.random).mockReturnValue(0.99);
    const after = E.advanceProSeason(clone(before), E.FALLBACK_CLUBS);
    const observed = rating98CostObservation('rating98-old-age', before, after);
    expect(after.pace).toBe(92);
    for (const key of RATING98_KEYS.filter(key => key !== 'pace')) expect(after[key], key).toBe(94);
    expect(observed.derived).toBe(94);
    expect(after.overall, 'SC_RATING98_AGE_STORED_OVR').toBe(observed.derived);
    expect(observed.displayed).toBe(observed.derived); expect(observed.saved.overall).toBe(observed.derived);
  });

  it('rating98 diagnostic legitimate prison skill loss stays in stored and displayed overall', () => {
    const before = { ...rating98Guard(24), prisonSeasons: 1 };
    vi.mocked(Math.random).mockReturnValue(0.99);
    const after = E.advanceProSeason(clone(before), E.FALLBACK_CLUBS);
    const observed = rating98CostObservation('rating98-prison', before, after);
    expect(after.seasons[after.seasons.length - 1].club).toBe('PRISON');
    for (const key of RATING98_KEYS) expect(after[key], key).toBe(93);
    expect(observed.derived).toBe(93);
    expect(after.overall, 'SC_RATING98_PRISON_STORED_OVR').toBe(observed.derived);
    expect(observed.displayed).toBe(observed.derived); expect(observed.saved.overall).toBe(observed.derived);
  });

  it('rating98 diagnostic PED removal updates stored and displayed overall after its five-point skill cost', () => {
    const before = { ...rating98Guard(24), pedActive: true, pedSeasonsRemaining: 3 };
    vi.mocked(Math.random).mockReturnValue(0);
    const after = E.advanceProSeason(clone(before), E.FALLBACK_CLUBS);
    const observed = rating98CostObservation('rating98-ped-loss', before, after);
    expect(after.seasons[after.seasons.length - 1].club).toBe('BANNED (PED)');
    expect(after.pedActive).toBe(false); expect(after.pedSeasonsRemaining).toBe(0);
    for (const key of RATING98_KEYS) expect(after[key], key).toBe(93);
    expect(observed.derived).toBe(93);
    expect(after.overall, 'SC_RATING98_PED_STORED_OVR').toBe(observed.derived);
    expect(observed.displayed, 'SC_RATING98_PED_DISPLAYED_OVR').toBe(observed.derived);
    expect(observed.saved.overall, 'SC_RATING98_PED_SAVED_OVR').toBe(observed.derived);
  });
});
