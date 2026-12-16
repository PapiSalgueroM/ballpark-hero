import { act, cleanup, fireEvent, render, within, type RenderResult } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FantasyDraft from '@/pages/FantasyDraft';
import type { DraftPlayer } from '@/components/fantasy-draft/PlayerPool';
import { supabase } from '@/integrations/supabase/client';
import { settleSeason, type SdSeason } from '@/lib/searchDiscard';
import { recordCompletion } from '@/lib/completions';
import { getTodayET } from '@/lib/dateUtils';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

const remote = vi.hoisted(() => ({
  players: [] as DraftPlayer[],
  criteria: null as string | null | Promise<string | null>,
  readPool: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: vi.fn(async (name: string) => {
      if (name !== 'fantasy-draft-daily') throw new Error('Unexpected fixture function: ' + name);
      return { data: { criteria: await remote.criteria }, error: null };
    }) },
    from: vi.fn((table: string) => {
      if (table !== 'fantasy_draft_players') throw new Error('Unexpected fixture table: ' + table);
      return { select: () => ({ order: remote.readPool }) };
    }),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: remote.toast, toasts: [] }) }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), getCurrentPlayerName: () => 'Fixture Manager' }));
vi.mock('@/lib/searchDiscard', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/searchDiscard')>();
  return { ...actual, settleSeason: vi.fn(actual.settleSeason) };
});

// Fictional test fixtures only. The real player pool and sports data are unchanged.
function fixture(): DraftPlayer[] {
  return ([['GK', 4, 10], ['DEF', 8, 20], ['MID', 6, 120], ['FWD', 28, 200]] as const)
    .flatMap(([position, count, value]) => Array.from({ length: count }, (_, i) => ({
      id: `fixture-${position}-${i}`, name: `Fixture ${position} ${String(i).padStart(2, '0')}`,
      position, nationality: 'Fixture Country', dominant_foot: 'Right',
      market_value_millions: value, age: 24,
    })));
}
function beforeFinalPick(userFirst: boolean) {
  const positions = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'];
  const used = new Map<string, number>();
  const allPicks = positions.flatMap((position, index) => {
    const offset = used.get(position) ?? 0;
    used.set(position, offset + 1);
    return [0, 1].map(seat => ['fixture', position, 2 * offset + (seat + index) % 2].join('-'));
  });
  return { receipt: { v: 1, date: getTodayET(), userFirst, criteria: null, picks: allPicks.slice(0, -1) },
    final: remote.players.find(p => p.id === allPicks[allPicks.length - 1])! };
}
function roster(view: RenderResult, side: 'Your XI' | 'AI XI'): DraftPlayer[] {
  const column = view.getByText(side, { exact: true }).parentElement!.parentElement!;
  return [...column.querySelectorAll('[data-draft-slot]')].flatMap(slot => {
    const name = slot.querySelector('[title]')?.getAttribute('title');
    if (!name) return [];
    const player = remote.players.find(p => p.name === name);
    expect(player, 'FD_FORMATION_SETUP_RENDERED_PLAYER').toBeDefined();
    return [player!];
  });
}
function shape(team: readonly ({ position: string } | null)[]) {
  return Object.fromEntries(['GK', 'DEF', 'MID', 'FWD'].map(position =>
    [position, team.filter(p => p?.position === position).length]));
}
async function openDraft() {
  const view = render(<FantasyDraft />);
  await act(async () => {});
  fireEvent.click(view.getByRole('button', { name: 'Start Draft' }));
  await act(async () => {});
  expect(view.getByRole('heading', { name: 'Player Pool' })).toBeVisible();
  return view;
}
async function userTurn(view: RenderResult) {
  for (let i = 0; i < 3 && !view.queryByText('Your Pick', { exact: true }); i += 1) {
    await act(async () => { vi.advanceTimersByTime(2000); });
  }
  expect(view.getByText('Your Pick', { exact: true })).toBeVisible();
}
function available(view: RenderResult, position: string) {
  const taken = new Set([...roster(view, 'Your XI'), ...roster(view, 'AI XI')].map(p => p.id));
  const player = remote.players.find(p => p.position === position && !taken.has(p.id));
  expect(player, 'FD_FORMATION_SETUP_UNDRAFTED_POSITION').toBeDefined();
  return player!;
}
function searchPlayer(view: RenderResult, player: DraftPlayer) {
  fireEvent.change(view.getByRole('textbox', { name: 'Search players' }), { target: { value: player.name } });
  const heading = view.getByRole('heading', { name: 'Player Pool' });
  const pool = heading.parentElement!.parentElement!;
  return within(pool).getByText(player.name, { selector: 'p', exact: true }).closest('button')!;
}
async function pickPosition(view: RenderResult, position: string) {
  await userTurn(view);
  const button = searchPlayer(view, available(view, position));
  expect(button).toBeEnabled();
  fireEvent.click(button);
}
async function finishAiTurn(view: RenderResult) {
  for (let i = 0; i < 3 && !view.queryByText('Draft Complete!', { exact: true }); i += 1) {
    await act(async () => { vi.advanceTimersByTime(2000); });
  }
  expect(view.getByText('Draft Complete!', { exact: true })).toBeVisible();
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  remote.players = fixture();
  remote.criteria = null;
  remote.readPool.mockReset();
  remote.readPool.mockImplementation(async () => ({ data: remote.players, error: null }));
});
afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Fantasy Draft unfinished receipt', () => {
  const key = () => `fantasy-draft-in-progress-${getTodayET()}`;

  it('resumes a Scout draft with the actual scarce pick, its reason and the standard season verdict', async () => {
    remote.players = fixture().map(p => ({...p, market_value_millions: p.position === 'FWD' ? 100
      : p.id === 'fixture-DEF-0' ? 85 : p.position === 'MID' ? 60 : 15}));
    const view = render(<FantasyDraft />);
    await act(async () => {});
    fireEvent.change(view.getByLabelText('Opponent for a new draft'), {target:{value:'scout'}});
    fireEvent.click(view.getByRole('button', {name:'Start Draft'}));
    await act(async () => {});
    await pickPosition(view, 'GK');
    await userTurn(view);
    expect(roster(view, 'AI XI').map(p => p.position)).toEqual(['FWD', 'DEF']);
    expect(view.getByLabelText('Scout rival report')).toHaveTextContent(/DEF.*85.*15/);
    const raw = localStorage.getItem(key())!;
    expect(JSON.parse(raw)).toMatchObject({rival:'scout', userFirst:true});
    view.unmount();
    const again = render(<FantasyDraft />);
    await act(async () => {});
    fireEvent.click(again.getByRole('button', {name:'Resume Draft'}));
    await act(async () => {});
    expect(again.getByLabelText('Scout rival report')).toHaveTextContent(/DEF.*85.*15/);
    expect(localStorage.getItem(key())).toBe(raw);
    for (const pos of ['DEF','DEF','DEF','DEF','MID','MID','MID','FWD','FWD','FWD']) await pickPosition(again, pos);
    await finishAiTurn(again);
    expect(settleSeason).toHaveBeenCalledTimes(1);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key())).toBeNull();
  });

  it('prices both snake orders without picking, then commits and resumes the chosen player once', async () => {
    remote.criteria = 'Under 25s: Every player must be 25 or younger';
    const view = await openDraft();
    const rolls = vi.mocked(Math.random).mock.calls.length;
    fireEvent.click(view.getByRole('button', { name: 'Plan two picks' }));
    fireEvent.change(view.getByLabelText('First pick'), { target: { value: 'fixture-DEF-0' } });
    fireEvent.change(view.getByLabelText('Next target'), { target: { value: 'fixture-FWD-0' } });
    expect(view.getByLabelText('Draft forecast')).toHaveTextContent('69%');
    fireEvent.click(view.getByRole('button', { name: 'Reverse order' }));
    expect(view.getByLabelText('Draft forecast')).toHaveTextContent('100%');
    expect(localStorage.getItem(key())).toBeNull();
    expect(vi.mocked(Math.random).mock.calls.length).toBe(rolls);
    fireEvent.click(view.getByRole('button', { name: 'Draft Fixture FWD 00' }));
    expect(JSON.parse(localStorage.getItem(key())!).picks).toEqual(['fixture-FWD-0']);
    view.unmount();
    const again = render(<FantasyDraft />);
    fireEvent.click(again.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    await userTurn(again);
    expect(roster(again, 'Your XI').map(p => p.id)).toEqual(['fixture-FWD-0']);
    expect(roster(again, 'AI XI').map(p => p.id)).toEqual(['fixture-FWD-1', 'fixture-FWD-2']);
    fireEvent.click(again.getByRole('button', { name: 'Plan two picks' }));
    expect(again.getByLabelText('Draft forecast')).toHaveTextContent('You pick again immediately.');
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('restores the original rule, snake order and both sides mid-AI, then settles once', async () => {
    const rule = 'Under 25s: Every player must be 25 or younger';
    remote.criteria = rule;
    const draft = await openDraft();
    await pickPosition(draft, 'GK');
    await act(async () => { vi.advanceTimersByTime(2000); });
    const human = roster(draft, 'Your XI'), cpu = roster(draft, 'AI XI');
    expect(human).toHaveLength(1);
    expect(cpu).toHaveLength(1);
    const receipt = localStorage.getItem(key());
    expect(JSON.parse(receipt!)).toMatchObject({ date: getTodayET(), userFirst: true, criteria: rule,
      picks: [human[0].id, cpu[0].id] });
    draft.unmount();
    remote.criteria = 'Bargain Hunt: Every player must cost £60M or less';
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const w = render(<FantasyDraft />);
    fireEvent.click(w.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    expect(w.getByText(rule, { exact: true })).toBeVisible();
    expect(roster(w, 'Your XI')).toEqual(human);
    expect(roster(w, 'AI XI')).toEqual(cpu);
    expect(localStorage.getItem(key())).toBe(receipt);
    await userTurn(w);
    expect(roster(w, 'AI XI')).toHaveLength(2);
    for (const position of ['DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD']) {
      await pickPosition(w, position);
    }
    await finishAiTurn(w);
    expect(settleSeason).toHaveBeenCalledTimes(1);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key())).toBeNull();
    w.unmount();
    const again = render(<FantasyDraft />);
    await act(async () => {});
    expect(again.queryByRole('button', { name: 'Resume Draft' })).toBeNull();
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('holds the exact ordinary pick until the browser accepts its bytes', async () => {
    const draft = await openDraft();
    const keeper = available(draft, 'GK');
    const set = Storage.prototype.setItem;
    const ignore = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name !== key()) set.call(this, name, value);
    });
    fireEvent.click(searchPlayer(draft, keeper));
    const wanted = ignore.mock.calls.find(([name]) => name === key())?.[1];
    expect(JSON.parse(wanted!).picks).toEqual([keeper.id]);
    expect(localStorage.getItem(key())).toBeNull();
    expect(roster(draft, 'Your XI')).toEqual([]);
    expect(hasPendingSaves()).toBe(true);
    act(() => expect(settlePendingSaves()).toBe(false));
    expect(ignore).toHaveBeenLastCalledWith(key(), wanted);

    ignore.mockRestore();
    fireEvent.click(draft.getByRole('button', { name: 'Retry pick' }));
    expect(localStorage.getItem(key())).toBe(wanted);
    expect(roster(draft, 'Your XI')).toEqual([keeper]);
    expect(hasPendingSaves()).toBe(false);
    draft.unmount();

    const reopened = render(<FantasyDraft />);
    fireEvent.click(reopened.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    expect(roster(reopened, 'Your XI')).toEqual([keeper]);
    expect(localStorage.getItem(key())).toBe(wanted);
  });

  it('withholds the final score and credits only once when a silent deletion is retried before refresh', async () => {
    const { receipt, final } = beforeFinalPick(false);
    const raw = JSON.stringify(receipt);
    localStorage.setItem(key(), raw);
    const draft = render(<FantasyDraft />);
    fireEvent.click(draft.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    const remove = Storage.prototype.removeItem;
    const ignore = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, name) {
      if (name !== key()) remove.call(this, name);
    });
    fireEvent.click(searchPlayer(draft, final));
    expect(ignore).toHaveBeenCalledWith(key());
    expect(localStorage.getItem(key())).toBe(raw);
    expect(draft.queryByText('Draft Complete!', { exact: true })).toBeNull();
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(hasPendingSaves()).toBe(true);
    expect(draft.getByRole('button', { name: 'Retry final pick' })).toBeVisible();

    ignore.mockRestore();
    act(() => {
      expect(settlePendingSaves()).toBe(true);
      expect(localStorage.getItem(key())).toBeNull();
      expect(recordCompletion).toHaveBeenCalledTimes(1);
    });
    expect(draft.getByText('Draft Complete!', { exact: true })).toBeVisible();
    draft.unmount();
    const reopened = render(<FantasyDraft />);
    await act(async () => {});
    expect(reopened.queryByRole('button', { name: 'Resume Draft' })).toBeNull();
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('refuses a saved player missing from the current pool and can start fresh', async () => {
    localStorage.setItem(key(), JSON.stringify({ v: 1, date: getTodayET(), userFirst: true, criteria: null, picks: ['not-in-pool'] }));
    const w = render(<FantasyDraft />);
    fireEvent.click(w.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    expect(w.getByText('That saved draft no longer matches the player pool.')).toBeVisible();
    expect(recordCompletion).not.toHaveBeenCalled();
    fireEvent.click(w.getByRole('button', { name: 'Start Draft' }));
    await act(async () => {});
    expect(roster(w, 'Your XI')).toEqual([]);
    expect(roster(w, 'AI XI')).toEqual([]);
  });

  it('blocks stale same-day picks while preserving another tab’s receipt', async () => {
    const container = () => document.body.appendChild(document.createElement('div'));
    const a = render(<FantasyDraft />, { container: container() });
    const b = render(<FantasyDraft />, { container: container() });
    await act(async () => {});
    await act(async () => {
      for (const view of [a, b]) fireEvent.click(within(view.container).getByRole('button', { name: 'Start Draft' }));
    });
    const first = remote.players.find(player => player.position === 'GK')!;
    const other = remote.players.find(player => player.position === 'DEF')!;
    const pickIn = (view: RenderResult, player: DraftPlayer) => {
      const scope = within(view.container);
      fireEvent.change(scope.getByRole('textbox', { name: 'Search players' }), { target: { value: player.name } });
      fireEvent.click(scope.getByText(player.name, { selector: 'p', exact: true }).closest('button')!);
    };
    pickIn(a, first);
    const saved = localStorage.getItem(key());
    pickIn(b, other);
    expect(within(b.container).getByText(/Your saved draft changed in another tab/)).toBeVisible();
    expect(within(b.container).getByRole('status', { name: 'Your formation' })).toHaveTextContent('GK 0/1');
    expect(localStorage.getItem(key())).toBe(saved);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('accepts only one final pick when the same receipt is open in two views', async () => {
    const { receipt, final } = beforeFinalPick(false);
    localStorage.setItem(key(), JSON.stringify(receipt));
    const renderDraft = () => render(<FantasyDraft />, { container: document.body.appendChild(document.createElement('div')) });
    const a = renderDraft();
    const b = renderDraft();
    for (const view of [a, b]) fireEvent.click(within(view.container).getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    const finalButtons = [a, b].map(view => {
      const scope = within(view.container);
      expect(scope.getByText('Round 11 • Pick 22/22')).toBeVisible();
      fireEvent.change(scope.getByRole('textbox', { name: 'Search players' }), { target: { value: final.name } });
      const button = scope.getByText(final.name, { selector: 'p', exact: true }).closest('button')!;
      expect(button).toBeEnabled();
      return button;
    });
    await act(async () => { finalButtons.forEach(button => fireEvent.click(button)); });
    expect(within(a.container).getByText('Draft Complete!', { exact: true })).toBeVisible();
    expect(within(b.container).getByText(/Your saved draft changed in another tab/)).toBeVisible();
    expect(within(b.container).queryByText('Draft Complete!', { exact: true })).toBeNull();
    expect(settleSeason).toHaveBeenCalledTimes(1);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key())).toBeNull();
  });

  it.each(['newer receipt', 'unmount', 'retry AI clear'] as const)('protects the queued final pick during %s', async scenario => {
    const { receipt } = beforeFinalPick(true);
    const original = JSON.stringify(receipt);
    localStorage.setItem(key(), original);
    const view = render(<FantasyDraft />);
    fireEvent.click(view.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    expect(view.getByText('Round 11 • Pick 22/22')).toBeVisible();
    expect(view.getByText('AI is picking...', { exact: true })).toBeVisible();
    let accept!: () => void;
    const locks = Object.getOwnPropertyDescriptor(navigator, 'locks');
    Object.defineProperty(navigator, 'locks', { configurable: true, value: {
      request: (_name: string, run: () => void) => new Promise<void>(resolve => {
        accept = () => { run(); resolve(); };
      }),
    } });
    try {
      await act(async () => { vi.advanceTimersByTime(2000); });
      expect(accept).toEqual(expect.any(Function));
      expect(localStorage.getItem(key())).toBe(original);
      if (scenario === 'retry AI clear') {
        const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => { throw new Error('Refused'); });
        await act(async () => { accept(); });
        expect(remove).toHaveBeenCalledWith(key());
        expect(localStorage.getItem(key())).toBe(original);
        expect(recordCompletion).not.toHaveBeenCalled();
        fireEvent.click(view.getByRole('button', { name: 'Retry final pick' }));
        await act(async () => { accept(); });
        expect(view.getByText('Draft Complete!', { exact: true })).toBeVisible();
        expect(recordCompletion).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem(key())).toBeNull();
      } else {
        const held = scenario === 'unmount' ? original : JSON.stringify({ ...receipt, userFirst: false, picks: receipt.picks.slice(0, 1) });
        localStorage.setItem(key(), held);
        if (scenario === 'unmount') view.unmount();
        await act(async () => { accept(); });
        expect(localStorage.getItem(key())).toBe(held);
        expect(recordCompletion).not.toHaveBeenCalled();
        if (scenario === 'newer receipt') expect(view.getByText(/Your saved draft changed in another tab/)).toBeVisible();
      }
    } finally {
      if (locks) Object.defineProperty(navigator, 'locks', locks);
      else Reflect.deleteProperty(navigator, 'locks');
    }
  });

  it('retries a failed pool request while holding the original resume', async () => {
    const original = JSON.stringify({ v: 1, date: getTodayET(), userFirst: true, criteria: null, picks: ['fixture-GK-0'] });
    localStorage.setItem(key(), original);
    remote.readPool.mockResolvedValueOnce({ data: [], error: null });
    const w = render(<FantasyDraft />);
    fireEvent.click(w.getByRole('button', { name: 'Resume Draft' }));
    await act(async () => {});
    expect(localStorage.getItem(key())).toBe(original);
    fireEvent.click(w.getByRole('button', { name: 'Retry players' }));
    await act(async () => {});
    expect(roster(w, 'Your XI')).toMatchObject([{ id: 'fixture-GK-0' }]);
    expect(w.getByText('AI is picking...', { exact: true })).toBeVisible();
    expect(localStorage.getItem(key())).toBe(original);
  });

  it('does not offer a receipt from the previous Eastern day', async () => {
    vi.setSystemTime(new Date('2026-11-14T04:59:50Z'));
    const previous = key();
    localStorage.setItem(previous, JSON.stringify({ v: 1, date: getTodayET(), userFirst: true, criteria: null, picks: ['fixture-GK-0'] }));
    vi.setSystemTime(new Date('2026-11-14T05:00:10Z'));
    expect(key()).not.toBe(previous);
    const draft = render(<FantasyDraft />);
    await act(async () => {});
    expect(draft.queryByRole('button', { name: 'Resume Draft' })).toBeNull();
    fireEvent.click(draft.getByRole('button', { name: 'Start Draft' }));
    await act(async () => {});
    expect(roster(draft, 'Your XI')).toEqual([]);
    expect(roster(draft, 'AI XI')).toEqual([]);
  });
});

describe('Fantasy Draft player pool recovery', () => {
  it.each(['resolved', 'failed'] as const)('waits for the pending rule before allowing a first pick (%s)', async outcome => {
    const rule = 'Under 25s: Every player must be 25 or younger';
    let reply!: (value: string) => void;
    let fail!: (reason: Error) => void;
    remote.criteria = new Promise<string>((resolve, reject) => { reply = resolve; fail = reject; });
    remote.players = remote.players.map(p => p.id === 'fixture-FWD-0' ? { ...p, age: 31 } : p);
    const view = render(<FantasyDraft />);
    const start = view.getByRole('button', { name: 'Start Draft' });
    expect(start).toBeDisabled();
    fireEvent.click(start);
    expect(remote.readPool).not.toHaveBeenCalled();
    expect(view.queryByRole('heading', { name: 'Player Pool' })).toBeNull();

    await act(async () => {
      if (outcome === 'resolved') reply(rule);
      else fail(new Error('Fixture criteria unavailable'));
    });
    expect(view.getByText(outcome === 'resolved' ? rule : "Could not load today's criteria.")).toBeVisible();
    expect(start).toBeEnabled();
    await act(async () => { fireEvent.click(start); });
    const olderPlayer = searchPlayer(view, remote.players.find(p => p.id === 'fixture-FWD-0')!);
    if (outcome === 'resolved') {
      expect(olderPlayer).toBeDisabled();
      await pickPosition(view, 'GK');
      expect(roster(view, 'Your XI')).toMatchObject([{ position: 'GK', age: 24 }]);
    } else {
      expect(olderPlayer).toBeEnabled();
      fireEvent.click(olderPlayer);
      expect(roster(view, 'Your XI')).toMatchObject([{ position: 'FWD', age: 31 }]);
    }
    expect(supabase.functions.invoke).toHaveBeenCalledExactlyOnceWith('fantasy-draft-daily', { timeout: 10_000 });
    expect(remote.readPool).toHaveBeenCalledTimes(1);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  const failures = {
    empty: async () => ({ data: [], error: null }),
    error: async () => ({ data: null, error: { message: 'Fixture request failed' } }),
    thrown: async () => { throw new Error('Fixture transport disconnected'); },
  };

  it.each([
    ['empty', 'user'], ['empty', 'ai'],
    ['error', 'user'], ['error', 'ai'],
    ['thrown', 'user'], ['thrown', 'ai'],
  ] as const)('recovers from %s with the %s-first draft intact', async (cause, seat) => {
    const criteria = 'Under 25s: Every player must be 25 or younger';
    remote.criteria = criteria;
    remote.readPool.mockImplementationOnce(failures[cause]);
    let resolveRetry!: (reply: { data: DraftPlayer[]; error: null }) => void;
    const pending = new Promise<{ data: DraftPlayer[]; error: null }>(resolve => { resolveRetry = resolve; });
    remote.readPool.mockImplementationOnce(() => pending);
    const random = vi.mocked(Math.random);
    random.mockReturnValue(seat === 'user' ? 0.1 : 0.9);
    const turn = seat === 'user' ? 'Your Pick' : 'AI is picking...';
    const view = render(<FantasyDraft />);
    await act(async () => {});
    expect(view.getByText(criteria)).toBeVisible();
    random.mockClear();

    await act(async () => { fireEvent.click(view.getByRole('button', { name: 'Start Draft' })); });
    expect(view.getByRole('alert')).toHaveTextContent("Couldn't load the players.");
    expect(view.queryByRole('heading', { name: 'Player Pool' })).toBeNull();
    expect(view.getByText(turn, { exact: true })).toBeVisible();
    expect(view.getByText('Round 1 • Pick 1/22', { exact: true })).toBeVisible();
    expect(view.getByText(criteria)).toBeVisible();
    expect(random).toHaveBeenCalledTimes(1);

    fireEvent.click(view.getByRole('button', { name: 'Retry players' }));
    expect(view.queryByRole('button', { name: 'Retry players' })).toBeNull();
    expect(view.queryByRole('heading', { name: 'Player Pool' })).toBeNull();
    expect(remote.readPool.mock.calls).toEqual([['name'], ['name']]);
    await act(async () => { resolveRetry({ data: remote.players, error: null }); });

    expect(view.getByRole('heading', { name: 'Player Pool' })).toBeVisible();
    expect(view.getByText(turn, { exact: true })).toBeVisible();
    expect(view.getByText('Round 1 • Pick 1/22', { exact: true })).toBeVisible();
    expect(view.getByText(criteria)).toBeVisible();
    expect(random).toHaveBeenCalledTimes(1);
    expect(supabase.functions.invoke).toHaveBeenCalledExactlyOnceWith('fantasy-draft-daily', { timeout: 10_000 });
    await pickPosition(view, 'GK');
    expect(roster(view, 'Your XI')).toMatchObject([{ position: 'GK', age: 24 }]);
    expect(roster(view, 'AI XI')).toHaveLength(seat === 'ai' ? 1 : 0);
    expect(remote.readPool).toHaveBeenCalledTimes(2);
    expect(recordCompletion).not.toHaveBeenCalled();
  });
});

describe('Fantasy Draft forms both starting XIs before settlement', () => {
  it('settles a balanced human draft against an AI with the same complete formation', async () => {
    const view = await openDraft();
    for (const position of ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD']) {
      await pickPosition(view, position);
    }
    await finishAiTurn(view);
    expect(settleSeason).toHaveBeenCalledTimes(1);
    const [you, ai] = vi.mocked(settleSeason).mock.calls[0];
    expect(shape(you), 'FD_FORMATION_HUMAN_SETTLE_INPUT').toEqual({ GK: 1, DEF: 4, MID: 3, FWD: 3 });
    expect(shape(ai), 'FD_FORMATION_AI_SETTLE_INPUT').toEqual({ GK: 1, DEF: 4, MID: 3, FWD: 3 });
    expect(you).toHaveLength(11);
    expect(ai).toHaveLength(11);
    expect(new Set([...you, ...ai].map(p => p!.name)).size).toBe(22);
    for (const label of ['Your formation', 'AI formation']) {
      expect(view.getByRole('status', { name: label })).toHaveTextContent('GK 1/1');
      expect(view.getByRole('status', { name: label })).toHaveTextContent('DEF 4/4');
      expect(view.getByRole('status', { name: label })).toHaveTextContent('MID 3/3');
      expect(view.getByRole('status', { name: label })).toHaveTextContent('FWD 3/3');
    }
    // The real season result stays authoritative, including an AI win or an upset.
    const result = vi.mocked(settleSeason).mock.results[0].value as SdSeason;
    const verdict = result.winner === 0 ? 'Your draft wins the season!'
      : result.winner === -1 ? 'Dead level after 38 games' : 'The AI drafted better';
    expect(view.getByText(verdict, { exact: true })).toBeVisible();
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordCompletion).mock.calls[0][3]).toBe(result.winner === 0 ? 1 : 0);
  });

  it('rejects a fourth human forward while other formation slots remain open', async () => {
    const view = await openDraft();
    await pickPosition(view, 'FWD');
    await pickPosition(view, 'FWD');
    await pickPosition(view, 'FWD');
    await userTurn(view);
    const before = roster(view, 'Your XI').map(p => p.id);
    expect(before).toHaveLength(3);
    const button = searchPlayer(view, available(view, 'FWD'));
    expect(button, 'FD_FORMATION_FOURTH_FORWARD_BLOCKED').toBeDisabled();
    fireEvent.click(button);
    expect(roster(view, 'Your XI').map(p => p.id)).toEqual(before);
    expect(view.getByRole('status', { name: 'Your formation' })).toHaveTextContent('FWD 3/3');
    expect(settleSeason).not.toHaveBeenCalled();
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('relaxes exhausted daily criteria only inside the remaining formation slots', async () => {
    remote.criteria = 'Under 25s: Every player must be 25 or younger';
    remote.players = remote.players.map(p => p.position === 'DEF' ? { ...p, age: 30 } : p);
    const view = await openDraft();
    for (const position of ['FWD', 'FWD', 'FWD', 'MID', 'MID', 'MID', 'GK']) {
      await pickPosition(view, position);
    }
    await userTurn(view);
    expect(shape(roster(view, 'Your XI'))).toEqual({ GK: 1, DEF: 0, MID: 3, FWD: 3 });
    expect(settleSeason).not.toHaveBeenCalled();
    const defender = available(view, 'DEF');
    expect(searchPlayer(view, defender), 'FD_FORMATION_NEEDED_POSITION_CRITERIA_RELAXED').toBeEnabled();
    expect(view.getByRole('status', { name: 'Daily rule' })).toHaveTextContent(/relaxed/i);
    const before = roster(view, 'Your XI').map(p => p.id);
    const extraForward = searchPlayer(view, available(view, 'FWD'));
    expect(extraForward, 'FD_FORMATION_RELAXATION_CANNOT_ADD_FOURTH_FORWARD').toBeDisabled();
    fireEvent.click(extraForward);
    expect(roster(view, 'Your XI').map(p => p.id)).toEqual(before);
    for (let i = 0; i < 4; i += 1) await pickPosition(view, 'DEF');
    await finishAiTurn(view);
    expect(settleSeason).toHaveBeenCalledTimes(1);
    const [you, ai] = vi.mocked(settleSeason).mock.calls[0];
    expect(shape(you)).toEqual({ GK: 1, DEF: 4, MID: 3, FWD: 3 });
    expect(shape(ai)).toEqual({ GK: 1, DEF: 4, MID: 3, FWD: 3 });
    expect(roster(view, 'Your XI').filter(p => p.position === 'DEF').every(p => p.age === 30)).toBe(true);
  });

});
