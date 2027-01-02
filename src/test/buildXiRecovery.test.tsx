import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { clubs, clubTableNames } from '@/data/lineupTeams';
import { LINEUP_WAIT_MS, useLineupBuilder } from '@/hooks/useLineupBuilder';
import { BUILD_XI_DRAFT_KEY } from '@/lib/buildXiDraft';
import { selectedPick, squadPickVerifies, worldCupSquad } from '@/lib/buildXiSquad';
import { recordCompletion } from '@/lib/completions';
import { FORMATIONS } from '@/types/lineupBuilder';
import LineupBuilder from '@/pages/LineupBuilder';

const italy = { name: 'Italy', isNation: true };
const row = {
  player_name: 'Fixture Defender', nationality: 'Italy', world_cup_year: 2014, date_of_birth: '1990-04-25', caps: 7,
};
const defender = {
  key: 'fixture defender', name: row.player_name, rawName: row.player_name, matchRank: 0 as const, prominence: 4_000_000,
  meta: { nationality: 'Italy', position: 'Centre-Back', age: 23, year: 2014, value: 4_000_000, recordId: 7, club: 'Fixture Club' },
};
const squad = worldCupSquad('Italy', [row]);
const pick = selectedPick(defender);
const response = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const verdict = { rating: 'Fixture rating', headline: 'Fixture report', analysis: 'Fixture analysis' };
const saved = () => JSON.parse(localStorage.getItem(BUILD_XI_DRAFT_KEY)!);
const page = () => render(<MemoryRouter><LineupBuilder /></MemoryRouter>);
const flush = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(1); }); };

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => 'Tester' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: () => Promise.resolve([]) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: () => undefined }) }));
vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => ({
  SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture',
  supabase: { from(table: string) {
    const query = {
      select: () => query, eq: () => query, gte: () => query, limit: () => query, abortSignal: () => query,
      then: (resolve: (value: unknown) => void) => resolve({ data: table === 'world_cup_players' ? [row] : [], error: null }),
    };
    return query;
  } },
}));
vi.mock('@/lib/playerSearch', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/playerSearch')>(),
  searchPlayers: async ({ query }: { query: string }) => {
    const other = { ...defender, name: 'Different Player', rawName: 'Different Player', key: 'different player' };
    return { results: query ? [other] : [defender, other], error: null };
  },
}));

function seed(count = 11, missing = false) {
  const formation = '4-3-3';
  const teamAssignments = clubs.slice(0, 11).map(name => ({ name, isNation: false }));
  if (count < 11) teamAssignments[count] = italy;
  const slots = FORMATIONS[formation].slice(0, count).map((slot, index) => {
    const assignedTeam = teamAssignments[index].name;
    const playerName = 'Draft Player ' + index;
    return [index, { ...slot, assignedTeam, playerName, isNation: false,
      pick: { position: slot.role, rawName: playerName, club: clubTableNames(assignedTeam)[0], age: 25,
        year: 2026, value: missing && index === 1 ? undefined : 12_000_000 + index * 1_000_000 } }];
  });
  localStorage.setItem(BUILD_XI_DRAFT_KEY, JSON.stringify({ formation, teamAssignments, slots, draftChoice: { mode: 'mixed' }, seasonApproach: 'attack' }));
  return saved();
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  localStorage.setItem('lineup-rules-seen', '1');
  vi.clearAllMocks();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear(); });

describe('Mixed XI submit', () => {
  it.each(['request', 'json'])('finishes a stuck %s once and ignores a late report and a restored finish', async where => {
    const draft = seed();
    let finish!: () => void;
    const later = new Promise<void>(resolve => { finish = resolve; });
    const transport = vi.fn(async (_url: string, init: RequestInit) => {
      if (where === 'request') await later;
      return { ok: true, json: async () => { await later; return verdict; } };
    });
    vi.stubGlobal('fetch', transport);
    const view = page();
    const submit = screen.getByText('Submit Team');
    for (let i = 0; i < 10; i++) fireEvent.click(submit);
    await act(async () => { await vi.advanceTimersByTimeAsync(LINEUP_WAIT_MS - 1); });
    expect(saved()).toEqual(draft);
    expect(transport.mock.calls[0][1].signal?.aborted).toBe(false);
    await flush();
    const complete = saved();
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport.mock.calls[0][1].signal?.aborted).toBe(true);
    expect(complete.draft).toEqual(draft);
    expect(complete.result.verdict.analysis).toContain('Scored offline');
    expect(complete.result.season.meetings).toHaveLength(38);
    expect(recordCompletion).toHaveBeenCalledWith('/build-your-xi', 500, 'Tester', 0);
    finish(); await flush();
    view.unmount(); page(); await flush();
    expect(saved()).toEqual(complete);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('lets the player skip the wait and leaves missing data unranked', async () => {
    seed(11, true);
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    page();
    fireEvent.click(screen.getByText('Submit Team'));
    fireEvent.click(screen.getByText('Score from saved picks now'));
    await flush();
    expect(saved().result).toMatchObject({ verdict: { rating: 'Unrated XI' }, season: null });
    expect(recordCompletion).toHaveBeenCalledWith('/build-your-xi', undefined, 'Tester', 0);
  });

  it.each(['offline', 'bad body', 'placeholder', 'success'])('settles %s with no extra requests', async mode => {
    seed();
    const transport = vi.fn(async () => {
      if (mode === 'offline') throw new TypeError('Failed to fetch');
      return response(mode === 'success' ? verdict : mode === 'bad body' ? { error: 'unavailable' } : { ...verdict, headline: 'Squad locked in' });
    });
    vi.stubGlobal('fetch', transport);
    const view = renderHook(() => useLineupBuilder());
    await act(async () => view.result.current.evaluateTeam());
    expect(transport).toHaveBeenCalledTimes(1);
    if (mode === 'success') expect(saved().result.verdict).toEqual(verdict);
    else expect(saved().result.verdict.analysis).toContain('Scored offline');
  });

  it('cancels a pending submission on undo without awarding a result', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const view = renderHook(() => useLineupBuilder());
    act(() => { void view.result.current.evaluateTeam(); });
    act(() => { view.result.current.undoLastPick(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(LINEUP_WAIT_MS); });
    expect(saved().slots).toHaveLength(10);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('explains a duplicate on a restored draft and preserves the other picks', async () => {
    const draft = seed();
    draft.slots[2][1].playerName = draft.slots[3][1].playerName;
    localStorage.setItem(BUILD_XI_DRAFT_KEY, JSON.stringify(draft));
    const transport = vi.fn();
    vi.stubGlobal('fetch', transport);
    const view = renderHook(() => useLineupBuilder());
    await act(async () => view.result.current.evaluateTeam());
    expect(view.result.current.validationError).toContain('Draft Player 3 appears twice');
    expect(view.result.current.phase).toBe('reviewing');
    expect(saved()).toEqual(draft);
    expect(transport).not.toHaveBeenCalled();
    expect(recordCompletion).not.toHaveBeenCalled();
  });
});

describe('National team allowance recovery', () => {
  it('keeps search open after a spent allowance and accepts a suggested alternative without another online check', async () => {
    const draft = seed(2);
    const transport = vi.fn(async () => response({ valid: false, unverified: true, exhausted: true }));
    vi.stubGlobal('fetch', transport);
    page();
    fireEvent.change(screen.getByLabelText('Position to fill'), { target: { value: '2' } });
    await flush();
    const search = screen.getByPlaceholderText('Search players for Italy...');
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'Different' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(260); });
    fireEvent.keyDown(search, { key: 'Enter' });
    await flush();
    expect(saved()).toEqual(draft);
    expect(search).toBeEnabled();
    expect(screen.getByText(/allowance for today/)).toBeVisible();
    expect(screen.getByText(/Draw a club instead/)).toBeVisible();
    fireEvent.click(screen.getByText(row.player_name));
    await flush();
    expect(saved().slots[2][1].playerName).toBe(row.player_name);
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('offers only verified matches for this role and charges no online check', async () => {
    seed(2);
    const transport = vi.fn();
    vi.stubGlobal('fetch', transport);
    page();
    fireEvent.change(screen.getByLabelText('Position to fill'), { target: { value: '2' } });
    await flush();
    fireEvent.click(screen.getByText('Show verified squad players'));
    await flush();
    expect(screen.queryByText('Different Player')).toBeNull();
    fireEvent.click(screen.getByText(row.player_name));
    await flush();
    expect(saved().slots[2]).toMatchObject([2, { playerName: row.player_name, assignedTeam: 'Italy', pick }]);
    expect(transport).not.toHaveBeenCalled();
  });

  it('keeps the current picks and position when redrawing a club after an exhausted check', async () => {
    const prior = seed(2);
    const transport = vi.fn(async () => response({ valid: false, unverified: true, exhausted: true }));
    vi.stubGlobal('fetch', transport);
    const { result } = renderHook(() => useLineupBuilder());
    act(() => result.current.selectPosition(2));
    await act(async () => result.current.submitPlayer(row.player_name, { ...pick, age: 31 }, false, squad));
    expect(result.current.checkUnavailable).toBe(true);
    expect(saved()).toEqual(prior);
    act(() => { result.current.rerollTeam(true); });
    const team = result.current.currentTeam!;
    expect(team.isNation).toBe(false);
    expect(result.current.selectedPositionIndex).toBe(2);
    expect(saved().slots).toEqual(prior.slots);
    expect(saved().seasonApproach).toBe('attack');
    act(() => result.current.finishSpin());
    await act(async () => result.current.submitPlayer(row.player_name, { ...pick, club: clubTableNames(team.name)[0] }));
    expect(saved().slots).toHaveLength(3);
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('requires an unambiguous date, senior cap, exact name, nation, role and market row', () => {
    const verifies = (changes = {}, proof = squad) => squadPickVerifies(italy, 'CB', row.player_name, { ...pick, ...changes }, proof);
    expect(verifies()).toBe(true);
    for (const changes of [{ age: 30 }, { nationality: 'Brazil' }, { rawName: 'Defender' }, { recordId: undefined }, { rawPosition: 'Goalkeeper' }]) {
      expect(verifies(changes)).toBe(false);
    }
    expect(verifies({}, worldCupSquad('Italy', [{ ...row, caps: 0 }]))).toBe(false);
    expect(verifies({}, worldCupSquad('Italy', [{ ...row, caps: 0, date_of_birth: '1990-03-22' }, row]))).toBe(false);
    expect(verifies({}, worldCupSquad('Italy', [row, { ...row, date_of_birth: '1990-03-22' }]))).toBe(false);
    expect(verifies({}, worldCupSquad('Brazil', [row]))).toBe(false);
    const portugal = worldCupSquad('Portugal', [{ ...row, player_name: 'Vitinha', nationality: 'Portugal' }]);
    expect(squadPickVerifies({ name: 'Portugal', isNation: true }, 'CB', 'Vitinha',
      { ...pick, rawName: 'Vitinha', nationality: 'Portugal' }, portugal)).toBe(false);
  });
});
