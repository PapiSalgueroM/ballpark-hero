import './dailyReload/mocks';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SoccerCareerDraft } from '@/components/soccer-career/SoccerCareerCreator';
import { soccerCareerAthleteProfile } from '@/lib/simulationAthleteProfile';
import { defaultAppearance } from '@/lib/soccerCareerAppearance';
import { defaultPhysique } from '@/lib/soccerCareerAttributes';
import { readSoccerCareerCheckpoint, restoreSoccerCareerCheckpoint } from '@/lib/soccerCareerCheckpoint';
import { FALLBACK_CLUBS, advanceProSeason, initCareer, repairCareer, type CareerState, type PlayedCareerAction } from '@/lib/soccerCareerEngine';
import { advancePlayedLeagueWithArchive } from '@/lib/soccerCareerPlayedLeagueEvents';
import { importSoccerCareerSave } from '@/lib/soccerCareerPortable';
import { parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';
import SoccerCareer, { startSoccerCareer } from '@/pages/SoccerCareer';
import SoccerCareerEntry from '@/pages/SoccerCareerEntry';
import { mountPage, type MountedPage } from './dailyReload/harness';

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
  Select: ({ value, onValueChange, children }: any) => <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value }: { value: string }) => <option value={value}>{value}</option>,
  SelectGroup: ({ children }: any) => <>{children}</>,
  SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

const KEY = 'soccerCareerSave';
const SECOND_KEY = 'soccerCareerSave-slot-2';
const THIRD_KEY = 'soccerCareerSave-slot-3';
const SECOND_PATH = '/soccer-career?slot=2';
const draft: SoccerCareerDraft = {
  playerName: 'Academy Test', nationality: 'England', position: 'ST', era: '2020-24',
  stats: { pace: 87, shooting: 87, passing: 87, dribbling: 87, defending: 87, physical: 87, reflexes: 87 },
  overall: 87, potential: 95, startYear: 2020, clubs: FALLBACK_CLUBS,
  appearance: defaultAppearance(), physique: defaultPhysique('ST'), attrShape: {}, academyPreview: 'Wolves',
};

function initFromDraft(value: SoccerCareerDraft): CareerState {
  const { playerName, nationality, position, era, stats, overall, startYear, clubs, appearance, potential, physique, attrShape, academyPreview } = value;
  return initCareer(playerName, nationality, position, era, stats, overall, startYear, clubs, appearance, potential, physique, attrShape, academyPreview);
}

function replayRandom() {
  let seed = 1388345438;
  return vi.mocked(Math.random).mockClear().mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
}

function observeWorldIdDraws() {
  const entropy = vi.spyOn(crypto, 'getRandomValues');
  return () => entropy.mock.calls.filter(([words]) => words instanceof Uint32Array && words.length === 4).length;
}

function readCareer(raw: string | null): CareerState {
  expect(raw).not.toBeNull();
  return parseSoccerCareerSave(raw!) as CareerState;
}

async function prepareBegin(page: MountedPage) {
  const view = within(page.container);
  fireEvent.change(view.getByPlaceholderText('Enter your player name...'), { target: { value: draft.playerName } });
  const selects = page.container.querySelectorAll('select');
  for (const [index, value] of [draft.nationality, draft.position, draft.era].entries()) {
    fireEvent.change(selects[index], { target: { value } });
  }
  const waiting = view.getByRole('button', { name: /Begin Career/ });
  expect(waiting).toBeDisabled();
  fireEvent.click(waiting);
  await act(async () => { fireEvent.click(view.getByRole('button', { name: /Generate Starting Potential/ })); });
  act(() => { vi.advanceTimersByTime(1200); });
  const begin = view.getByRole('button', { name: /Begin Career/ });
  expect(begin).toBeEnabled();
  return begin;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-16T12:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.52);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Soccer Career world identity', () => {
  it('allocates one identity on Begin in each entry path and retains it across retries, turns, restore and import', async () => {
    const idDraws = observeWorldIdDraws();
    const store = Storage.prototype.setItem;
    let refused = true;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === SECOND_KEY) {
        attempts.push(bytes);
        if (refused) throw new DOMException('Save refused', 'QuotaExceededError');
      }
      store.call(this, key, bytes);
    });

    const starting = mountPage(<SoccerCareerEntry />, SECOND_PATH);
    const begin = await prepareBegin(starting);
    expect(idDraws()).toBe(0);
    expect(attempts).toEqual([]);
    await act(async () => { fireEvent.click(begin); });

    expect(idDraws()).toBe(1);
    expect(localStorage.getItem(SECOND_KEY)).toBeNull();
    expect(attempts).toHaveLength(1);
    const initial = readCareer(attempts[0]);
    const worldId = initial.playedMatchArchive?.worldId;
    expect(worldId).toMatch(/^[0-9a-f]{32}$/);
    expect(initial.phase).toBe('youth');
    expect(initial.playedMatchArchive?.events).toEqual([]);

    refused = false;
    await act(async () => { fireEvent.click(within(starting.container).getByRole('button', { name: 'Retry save' })); });
    expect(localStorage.getItem(SECOND_KEY)).toBe(attempts[0]);
    starting.unmount();

    let resumed!: MountedPage;
    await act(async () => { resumed = mountPage(<SoccerCareerEntry />, SECOND_PATH); });
    const beforeTurn = localStorage.getItem(SECOND_KEY);
    const next = resumed.container.querySelector('[data-career-action-bar] button');
    expect(next).toBeEnabled();
    await act(async () => { fireEvent.click(next!); });
    const advanced = localStorage.getItem(SECOND_KEY);
    expect(readCareer(advanced).age).toBe(initial.age + 1);
    expect(readCareer(advanced).playedMatchArchive?.worldId).toBe(worldId);
    resumed.unmount();

    const checkpoint = readSoccerCareerCheckpoint(localStorage, SECOND_KEY);
    expect(checkpoint?.raw).toBe(beforeTurn);
    expect(restoreSoccerCareerCheckpoint(localStorage, SECOND_KEY, advanced, checkpoint!.raw)).toBe('restored');
    const restored = localStorage.getItem(SECOND_KEY);
    expect(readCareer(restored).playedMatchArchive?.worldId).toBe(worldId);
    expect(importSoccerCareerSave(localStorage, THIRD_KEY, { kind: 'ready', raw: restored! })).toBe('imported');
    expect(readCareer(localStorage.getItem(THIRD_KEY)).playedMatchArchive?.worldId).toBe(worldId);
    expect(idDraws()).toBe(1);

    const fallback = mountPage(<SoccerCareer />, '/soccer-career');
    const fallbackBegin = await prepareBegin(fallback);
    expect(idDraws()).toBe(1);
    await act(async () => { fireEvent.click(fallbackBegin); });
    expect(idDraws()).toBe(2);
    const otherWorld = readCareer(localStorage.getItem(KEY)).playedMatchArchive?.worldId;
    expect(otherWorld).toMatch(/^[0-9a-f]{32}$/);
    expect(otherWorld).not.toBe(worldId);
  });

  it('reopens an older academy save without changing its saved bytes or allocating an identity', async () => {
    const idDraws = observeWorldIdDraws();
    const legacy = repairCareer(initFromDraft(draft));
    const untagged = serializeSoccerCareerSave(legacy);
    expect(serializeSoccerCareerSave(readCareer(untagged))).toBe(untagged);
    const raw = serializeSoccerCareerSave(legacy, SOCCER_CAREER_SAVE_VERSION);
    localStorage.setItem(SECOND_KEY, raw);

    let page!: MountedPage;
    await act(async () => { page = mountPage(<SoccerCareerEntry />, SECOND_PATH); });
    expect(page.container.querySelector('[data-career-action-bar] button')).toBeEnabled();
    const profile = within(page.container.querySelector<HTMLElement>('[data-career-player-row]')!);
    expect(profile.getByRole('heading', { name: new RegExp(legacy.playerName) })).toBeVisible();
    expect(profile.getByText(text => text.startsWith(`${legacy.position} · Age ${legacy.age} ·`))).toBeVisible();
    expect(profile.getByText('OVR').previousElementSibling).toHaveTextContent(String(legacy.overall));
    expect(localStorage.getItem(SECOND_KEY)).toBe(raw);
    expect(readCareer(raw)).not.toHaveProperty('playedMatchArchive');
    expect(idDraws()).toBe(0);
  });

  it('keeps the exact seeded academy state and random cursor and reuses its identity for the first played match', () => {
    const random = replayRandom();
    const existing = initFromDraft(draft);
    const nextDraw = Math.random();
    const draws = random.mock.results.map(result => result.value);

    replayRandom();
    const { playedMatchArchive, ...academy } = startSoccerCareer(draft);
    expect(JSON.stringify(academy)).toBe(JSON.stringify(existing));
    expect(Math.random()).toBe(nextDraw);
    expect(random.mock.results.map(result => result.value)).toEqual(draws);

    const current = startSoccerCareer({ ...draft, startYear: 2025 });
    const club = FALLBACK_CLUBS.find(candidate => candidate.name === 'Arsenal')!;
    replayRandom();
    const senior = advanceProSeason({
      ...current, phase: 'playing', age: 21, currentClub: club.name, currentClubCountry: club.country,
      currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league,
    }, FALLBACK_CLUBS, true, false, false, true);
    expect(senior.pendingPlayedLeague).toBeDefined();
    const allocate = vi.fn(() => 'unexpected-new-id');
    const edition = senior.pendingPlayedLeague!.ledger.edition;
    const submit = (state: CareerState, action: PlayedCareerAction) =>
      advancePlayedLeagueWithArchive(state, FALLBACK_CLUBS, { edition, afterRound: 0, action }, allocate);
    let prepared = submit(senior, { kind: 'prepare', choice: 'train' });
    const moment = prepared.pendingPlayedLeague?.ledger.preparation?.current?.moment;
    if (moment) prepared = submit(prepared, { kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] });
    const result = submit(prepared, { kind: 'round' });
    const event = result.playedMatchArchive?.events[0];
    const worldId = current.playedMatchArchive?.worldId;
    expect(playedMatchArchive?.events).toEqual([]);
    expect(worldId).toMatch(/^[0-9a-f]{32}$/);
    expect(result.playedMatchArchive?.worldId).toBe(worldId);
    expect(event).toMatchObject({ kind: 'MatchCompleted', worldId, payload: { edition: { worldId } } });
    expect(soccerCareerAthleteProfile(result).identity).toEqual({ worldId, actorId: event?.actor.id });
    expect(allocate).not.toHaveBeenCalled();
  });
});
