import fs from 'node:fs';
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
vi.mock('@/lib/freshBuild', async original => ({
  ...await original<typeof import('@/lib/freshBuild')>(),
  reloadToRetryChunk: vi.fn(() => true),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
  SelectContent: ({ children }: any) => <>{children}</>, SelectItem: ({ value, disabled, children }: any) => <option value={value} disabled={disabled}>{children}</option>,
  SelectGroup: ({ children }: any) => <>{children}</>, SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

import * as E from '@/lib/soccerCareerEngine';
import { attrTreeFor, defaultPhysique } from '@/lib/soccerCareerAttributes';
import { adjustClubsForYear } from '@/lib/careerEras';
import { CAREER_LEAGUE_SEASONS } from '@/data/careerLeagueSeasons';
import { SPAIN_1989_ACADEMY } from '@/data/careerSpain1989Academy';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';
import { withFirstTeamTraining } from '@/lib/soccerCareerAcademy';
import SoccerCareer, { getCreationSupport } from '@/pages/SoccerCareer';
import { SoccerCareerCreator } from '@/components/soccer-career/SoccerCareerCreator';
import { reloadToRetryChunk } from '@/lib/freshBuild';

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
  expect(state!.playerName).toBe('Roll Tester'); expect(state!.nationality).toBe('England'); expect(state!.position).toBe(pos);
  expect(state).toMatchObject({ era: '2020-24', age: 16, phase: 'youth', contractYearsLeft: 2, weeklyWage: 500 });
  expect(state!.startingOverall).toBe(shown.overall); expect(state!.overall).toBe(shown.overall);
  for (const [key, value] of Object.entries(shown.stats)) expect(state![key as keyof E.CareerState]).toBe(value);
  expect(state!.physique).toEqual(defaultPhysique(pos)); expect(state!.attrShape).toEqual({});
  expect(state!.potential).toBeGreaterThanOrEqual(state!.overall); expect(state!.potential).toBeLessThanOrEqual(99);
  expect(state!.seasons).toHaveLength(1); expect(state!.seasons[0].apps).toBe(0);
  expect(view.queryByText('Create Your Player')).toBeNull(); expect(localStorage.getItem(OTHER)).toBe('untouched');
  return state!;
}
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); localStorage.setItem(OTHER, 'untouched'); vi.clearAllMocks(); vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-16T12:00:00Z')); vi.spyOn(Math, 'random').mockReturnValue(0.52);
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); window.scrollTo = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Soccer Career creation roll belongs to its selected position', () => {
  it('limits the 1989 starting world to verified English division members', () => {
    const first = CAREER_LEAGUE_SEASONS['Premier League'][1989];
    const second = CAREER_LEAGUE_SEASONS.Championship[1989];
    expect(first).toMatchObject({ name: 'First Division', size: 20 });
    expect(second).toMatchObject({ name: 'Second Division', size: 24 });
    const candidates = adjustClubsForYear(E.FALLBACK_CLUBS, 1989);
    expect(candidates.filter(club => club.league === 'Premier League').map(club => club.name).sort()).toEqual([...first.clubs].sort());
    expect(candidates.filter(club => club.league === 'Championship').map(club => club.name).sort()).toEqual([...second.clubs].sort());
    expect(candidates.every(club => club.country === 'England')).toBe(true);
    expect(candidates.find(club => club.name === 'Man City')?.league).toBe('Premier League');
    expect(candidates.find(club => club.name === 'Leeds United')?.league).toBe('Championship');
    expect(candidates.some(club => club.name === 'Brentford')).toBe(false);
    expect(adjustClubsForYear(E.FALLBACK_CLUBS, 1990).some(club => club.country === 'France')).toBe(true);
  });

  it.each([13, 16])('starts the 1989 English academy at age %i and plays a senior season after reload', async age => {
    let view = prepare();
    const [nationality, , era] = view.container.querySelectorAll('select');
    const early = view.getByRole('option', { name: '1989 English academy' });
    expect(early).toBeEnabled();
    fireEvent.change(era, { target: { value: '1989' } });
    if (age === 13) {
      fireEvent.change(nationality, { target: { value: 'France' } });
      expect(early).toBeDisabled();
      expect(begin(view)).toBeDisabled();
      fireEvent.change(nationality, { target: { value: 'England' } });
      expect(view.getByRole('button', { name: /Generate Starting Potential/ })).toBeDisabled();
      fireEvent.change(era, { target: { value: '1989' } });
    }
    fireEvent.click(view.getByRole('radio', { name: String(age) }));
    roll(view);
    settle();
    const shown = placement(view)!;
    fireEvent.click(begin(view));
    const opened = saved()!;
    expect(opened).toMatchObject({ age, era: '1989', academyClubName: shown.name, phase: 'youth' });
    expect(CAREER_LEAGUE_SEASONS[opened.currentLeague][1989].clubs).toContain(shown.name);
    expect(opened.seasons[0]).toMatchObject({ year: 1989, type: 'youth', club: shown.name + ' Youth' });
    expect(opened.rival).toBeNull();
    view.unmount();
    view = mount();
    expect(saved()!.seasons).toEqual(opened.seasons);

    for (let currentAge = age; currentAge < 17; currentAge++) {
      fireEvent.click(view.getByRole('button', { name: 'Next Year' }));
      expect(saved()!.seasons.at(-1)).toMatchObject({ year: 1990 + currentAge - age, type: 'youth' });
    }
    await act(async () => { await import('@/components/soccer-career/SoccerOfferReview'); });
    fireEvent.click(view.getByRole('button', { name: `Review contract with ${shown.name}` }));
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    expect(saved()!.phase).toBe('playing');
    fireEvent.click(view.getByRole('button', { name: 'Next Season' }));
    expect(saved()!.seasons.at(-1)).toMatchObject({ year: 1991 + 16 - age, type: 'playing', club: shown.name });
  });

  it.each([13, 16])('starts the 1989 Spanish academy at age %i and opens the recorded first-division format', async age => {
    let view = prepare();
    const [nationality, , era] = view.container.querySelectorAll('select');
    const spanish = view.getByRole('option', { name: '1989 Spanish academy' });
    const english = view.getByRole('option', { name: '1989 English academy' });
    expect(spanish).toBeDisabled();
    fireEvent.change(nationality, { target: { value: 'Spain' } });
    expect(english).toBeDisabled();
    expect(spanish).toBeEnabled();
    fireEvent.change(era, { target: { value: SPAIN_1989_ACADEMY.era } });
    if (age === 13) {
      fireEvent.change(nationality, { target: { value: 'France' } });
      expect(spanish).toBeDisabled();
      expect(view.getByRole('button', { name: /Generate Starting Potential/ })).toBeDisabled();
      fireEvent.change(nationality, { target: { value: 'Spain' } });
      fireEvent.change(era, { target: { value: SPAIN_1989_ACADEMY.era } });
    }
    fireEvent.click(view.getByRole('radio', { name: String(age) }));
    roll(view);
    settle();
    const shown = placement(view)!;
    expect(SPAIN_1989_ACADEMY.clubs).toContain(shown.name);
    fireEvent.click(begin(view));
    const opened = saved()!;
    expect(opened).toMatchObject({ age, nationality: 'Spain', era: SPAIN_1989_ACADEMY.era, academyClubName: shown.name,
      currentClub: shown.name + ' Youth', currentLeague: 'La Liga', phase: 'youth' });
    expect(CAREER_LEAGUE_SEASONS['La Liga'][1989]).toMatchObject({ size: 20 });
    expect(CAREER_LEAGUE_SEASONS['La Liga'][1989].clubs).toContain(shown.name);
    view.unmount();
    view = mount();
    expect(saved()).toMatchObject({ academyClubName: shown.name, seasons: opened.seasons, playedMatchArchive: opened.playedMatchArchive });
    const reopened = localStorage.getItem(KEY);
    view.unmount();
    view = mount();
    expect(localStorage.getItem(KEY)).toBe(reopened);
    for (let currentAge = age; currentAge < 17; currentAge++) {
      fireEvent.click(view.getByRole('button', { name: 'Next Year' }));
      expect(saved()!.seasons.at(-1)).toMatchObject({ year: 1990 + currentAge - age, type: 'youth' });
    }
    await act(async () => { await import('@/components/soccer-career/SoccerOfferReview'); });
    fireEvent.click(view.getByRole('button', { name: `Review contract with ${shown.name}` }));
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    expect(saved()).toMatchObject({ phase: 'playing', currentClub: shown.name, currentLeague: 'La Liga', age: 17 });
    fireEvent.click(view.getByRole('button', { name: 'Next Season' }));
    const year = 1991 + 16 - age;
    expect(saved()!.seasons.at(-1)).toMatchObject({ year, type: 'playing', club: shown.name });
    expect(CAREER_LEAGUE_SEASONS['La Liga'][year]).toMatchObject({ size: 20 });
    expect(CAREER_LEAGUE_SEASONS['La Liga'][year].clubs).toContain(shown.name);
    expect(localStorage.getItem(OTHER)).toBe('untouched');
  });

  it('honors both verified Spanish placements and refuses an unrelated or unqualified preview at any overall', () => {
    const route = SPAIN_1989_ACADEMY;
    for (const club of route.clubs) {
      expect(E.startingAcademyClub(E.FALLBACK_CLUBS, 'Spain', route.era, route.year, 25, club).name).toBe(club);
    }
    const ordinary = E.FALLBACK_CLUBS.filter(club => club.name === 'West Ham');
    expect(route.clubs).toContain(E.startingAcademyClub(ordinary, 'Spain', route.era, route.year, 25, 'West Ham').name);
    expect(route.clubs).toContain(E.startingAcademyClub(E.FALLBACK_CLUBS, 'Spain', route.era, route.year, 99, 'Athletic Bilbao').name);
  });

  it('restores setup after a reload that interrupted the initial engine load', async () => {
    const onBegin = vi.fn();
    const first = render(<MemoryRouter><SoccerCareerCreator onBegin={onBegin} loadSupport={() => new Promise<never>(() => {})} /></MemoryRouter>);
    fireEvent.change(first.getByLabelText('Player Name'), { target: { value: 'Reload Tester' } });
    for (const [index, value] of ['England', 'ST', '2020-24'].entries()) {
      fireEvent.change(first.container.querySelectorAll('select')[index], { target: { value } });
    }
    fireEvent.click(first.getByRole('radio', { name: '13' }));
    roll(first);
    position(first, 'GK');
    first.unmount();

    const second = render(<MemoryRouter><SoccerCareerCreator onBegin={onBegin} loadSupport={async () => getCreationSupport()} /></MemoryRouter>);
    expect(second.getByLabelText('Player Name')).toHaveValue('Reload Tester');
    expect(second.getByRole('radio', { name: '13' })).toBeChecked();
    expect([...second.container.querySelectorAll('select')].map(select => select.value)).toEqual(['England', 'GK', '2020-24']);
    await act(async () => roll(second));
    settle();
    expect(second.getByText('Scout Projection')).toBeVisible();
    expect(begin(second)).toBeEnabled();
    fireEvent.click(begin(second));
    expect(onBegin).toHaveBeenCalledWith(expect.objectContaining({ startAge: 13, position: 'GK' }));
    expect(localStorage.getItem(KEY)).toBeNull();
    second.unmount();

    const fresh = render(<MemoryRouter><SoccerCareerCreator onBegin={onBegin} loadSupport={async () => getCreationSupport()} /></MemoryRouter>);
    expect(fresh.getByLabelText('Player Name')).toHaveValue('');
    expect(fresh.getByRole('radio', { name: '16' })).toBeChecked();
  });

  it('admits an age-13 academy player and saves one academy year at a time until the first senior contract', async () => {
    let view = prepare();
    expect(view.getByRole('radio', { name: '16' })).toBeChecked();
    fireEvent.click(view.getByRole('radio', { name: '13' }));
    roll(view);
    settle();
    fireEvent.click(begin(view));
    const opened = saved()!;
    const academy = opened.academyClubName;
    expect(opened).toMatchObject({ age: 13, phase: 'youth', pendingOffers: [], contractYearsLeft: 0, weeklyWage: 0 });
    expect(opened.seasons).toMatchObject([{ age: 13, year: 2020, apps: 0, type: 'youth' }]);
    expect(opened.events[0]).toContain('aged 13');
    expect(withFirstTeamTraining(opened, true)).toBe(opened);

    for (const age of [13, 14, 15, 16]) {
      const accepted = localStorage.getItem(KEY)!;
      const expected = age === 13
        ? serializeSoccerCareerSave(E.repairCareer(parseSoccerCareerSave(accepted) as E.CareerState), SOCCER_CAREER_SAVE_VERSION)
        : accepted;
      view.unmount();
      view = mount();
      expect(localStorage.getItem(KEY)).toBe(expected);
      expect(view.getByText(new RegExp(`Age ${age}\\b`))).toBeVisible();
      expect(view.queryByRole('heading', { name: /Contract Offers/ })).toBeNull();
      const training = view.queryByRole('checkbox', { name: /Train with the first team/ });
      if (age === 16) {
        expect(training).toBeVisible();
        fireEvent.click(training!);
        expect(saved()!.academyPlacementBooked).toBe(true);
      } else expect(training).toBeNull();

      const before = saved()!;
      fireEvent.click(view.getByRole('button', { name: 'Next Year' }));
      const advanced = saved()!;
      expect(advanced.age).toBe(age + 1);
      expect(advanced.seasons.slice(0, -1)).toEqual(before.seasons);
      expect(advanced.seasons.at(-1)).toMatchObject({ age: age + 1, year: 2021 + age - 13, type: 'youth', club: `${academy} Youth` });
      expect(advanced.seasons.at(-1)?.apps).toBeGreaterThan(0);
      expect(advanced.intStats.caps).toBe(0);
      expect(advanced).toMatchObject({ contractYearsLeft: 0, weeklyWage: 0 });
      if (age < 16) expect(advanced).toMatchObject({ phase: 'youth', pendingOffers: [] });
    }

    const graduated = saved()!;
    expect(graduated).toMatchObject({ age: 17, phase: 'contract_offer' });
    expect(graduated.seasons.at(-1)?.academyPlacement).toEqual({ club: academy });
    const graduationBytes = localStorage.getItem(KEY);
    view.unmount();
    view = mount();
    expect(view.getByRole('heading', { name: /Contract Offers/ })).toBeVisible();
    expect(localStorage.getItem(KEY)).toBe(graduationBytes);
    await act(async () => { await import('@/components/soccer-career/SoccerOfferReview'); });
    fireEvent.click(view.getByRole('button', { name: `Review contract with ${academy}` }));
    fireEvent.click(view.getByRole('button', { name: 'Sign contract' }));
    const signed = saved()!;
    expect(signed).toMatchObject({ age: 17, phase: 'playing', currentClub: academy, pendingOffers: [] });
    expect(signed.weeklyWage).toBeGreaterThan(0);
    expect(signed.seasons.at(-1)?.academyPlacement).toEqual({ club: academy, signedWith: academy });
    expect(E.nextSeasonYear(signed)).toBe(2025);
    fireEvent.click(view.getByRole('button', { name: 'Next Season' }));
    expect(saved()!.seasons.at(-1)).toMatchObject({ age: 18, year: 2025, type: 'playing', club: academy });
    expect(localStorage.getItem(OTHER)).toBe('untouched');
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
    const loadSupport = vi.fn(() => new Promise<never>((_resolve, reject) => { failSupport = reject; }));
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
    expect(view.getByText("Couldn't load the clubs. Reload to try again.")).toBeVisible();
    expect(generate).toHaveFocus();
    expect(begin(view)).toBeDisabled();
    const reload = view.getByRole('button', { name: 'Reload to try again' });
    vi.mocked(reloadToRetryChunk).mockReturnValueOnce(false);
    fireEvent.click(reload);
    expect(view.getByRole('status').textContent).toMatch(/Reload paused/);
    fireEvent.click(reload);
    expect(reloadToRetryChunk).toHaveBeenCalledTimes(2);
    expect(loadSupport).toHaveBeenCalledOnce();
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
