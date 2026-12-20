import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReportQuestion from '@/components/game/ReportQuestion';
import ReportSiteIssue from '@/components/game/ReportSiteIssue';
import { registerClubManagerReport } from '@/lib/reportContext';
import { CATEGORIES } from '@/data/gameRegistry';
import { REPORT_KINDS_SITEWIDE } from '@/components/game/reportKinds';

const delivery = vi.hoisted(() => ({ invoke: vi.fn(), insert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: delivery.invoke }, from: (table: string) => { expect(table).toBe('question_reports'); return { insert: delivery.insert }; } } }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-10-12T02:00:00.000Z'));
  window.history.replaceState({}, '', '/player-bingo');
  delivery.invoke.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
  delivery.insert.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });

const surfaces = [
  { name: 'game report', page: () => <ReportQuestion gameType="player-bingo" gameContext={{ phase: 'playing', player: 'Fixture Player', criterion: 'fixture-1' }} />, submit: 'Submit Report', success: 'Thanks for reporting!', gameType: 'player-bingo', source: 'game-report-button' },
  { name: 'footer report', page: () => <ReportSiteIssue />, submit: 'Send report', success: 'Got it, thank you!', gameType: 'site', source: 'footer-report-button' },
];

for (const surface of surfaces) {
  describe(surface.name, () => {
    it('keeps the subtype and game context on fallback and shows a matching prompt', async () => {
      delivery.invoke.mockResolvedValue({ data: { ok: false }, error: null });
      const view = open();
      fireEvent.click(view.getByRole('button', { name: 'Wrong info' }));
      const specific = view.getByRole('combobox', { name: 'Specific issue (optional)' });
      fireEvent.change(specific, { target: { value: 'Wrong position' } });
      expect(view.getByRole('button', { name: 'Wrong info' })).toHaveAttribute('aria-pressed', 'true');
      expect(view.getByRole('textbox')).toHaveAccessibleDescription(/season and correction/);
      fireEvent.click(view.getByRole('button', { name: 'Bug' }));
      expect(specific).toHaveValue('Bug');
      fireEvent.change(specific, { target: { value: 'Save or load' } });
      expect(view.getByRole('textbox')).toHaveAccessibleDescription(/save slot/);
      fireEvent.change(view.getByRole('textbox'), { target: { value: 'Slot three after playoffs' } });
      await send(view);
      expect(delivery.insert).toHaveBeenCalledWith(expect.objectContaining({
        description: 'Save or load: Slot three after playoffs',
        game_context: expect.objectContaining({ path: '/player-bingo', source: surface.source }),
      }));
    });

    const open = () => {
      const view = render(surface.page());
      fireEvent.click(view.getByRole('button', { name: 'Report a problem' }));
      return view;
    };
    const send = async (view: ReturnType<typeof render>) => {
      await act(async () => { fireEvent.click(view.getByRole('button', { name: surface.submit })); });
    };

    it('cannot send a category without an actual typed description', async () => {
      const view = open(); fireEvent.click(view.getByRole('button', { name: 'Bug' }));
      expect(view.getByRole('button', { name: surface.submit })).toBeDisabled();
      await send(view);
      expect(delivery.invoke).not.toHaveBeenCalled(); expect(delivery.insert).not.toHaveBeenCalled();
    });

    it('rejects whitespace and permits short real details without an arbitrary length gate', async () => {
      const view = open(); fireEvent.change(view.getByRole('textbox'), { target: { value: '   \n ' } });
      expect(view.getByRole('button', { name: surface.submit })).toBeDisabled();
      fireEvent.change(view.getByRole('textbox'), { target: { value: ' Stuck ' } });
      expect(view.getByRole('button', { name: surface.submit })).toBeEnabled(); await send(view);
      expect(delivery.invoke).toHaveBeenCalledExactlyOnceWith('report-relay', { body: expect.objectContaining({ game_type: surface.gameType, description: 'Stuck' }) });
      expect(delivery.insert).not.toHaveBeenCalled(); expect(view.getByText(surface.success)).toBeInTheDocument();
    });

    it('omits game and browser fields on both delivery paths when unchecked', async () => {
      delivery.invoke.mockRejectedValue(new Error('Fixture outage'));
      const view = open();
      fireEvent.click(view.getByRole('checkbox', { name: /Include game and browser details/ }));
      fireEvent.change(view.getByRole('textbox'), { target: { value: 'The clock stopped' } });
      await send(view);
      const payload = delivery.invoke.mock.calls[0][1].body;
      expect(payload.game_context).toEqual({ path: '/player-bingo', date: '2026-10-11', submittedAt: '2026-10-12T02:00:00.000Z',
        source: surface.source, contextTruncated: false });
      expect(delivery.insert).toHaveBeenCalledExactlyOnceWith(payload);
    });

    it('sends trimmed details and shared diagnostics with the category', async () => {
      const view = open(); fireEvent.click(view.getByRole('button', { name: 'Bug' }));
      fireEvent.change(view.getByRole('textbox'), { target: { value: '  The tile rejected my player after I tapped it.  ' } }); await send(view);
      const payload = delivery.invoke.mock.calls[0][1].body;
      expect(payload).toMatchObject({ game_type: surface.gameType, description: 'Bug: The tile rejected my player after I tapped it.', game_context: { path: '/player-bingo', date: '2026-10-11', submittedAt: '2026-10-12T02:00:00.000Z', source: surface.source } });
      expect(payload.game_context.diagnostics).toHaveProperty('browser');
      if (surface.name === 'game report') expect(payload.game_context).toMatchObject({ phase: 'playing', player: 'Fixture Player', criterion: 'fixture-1' });
      expect(JSON.stringify(payload.game_context).length).toBeLessThan(1500);
    });

    it.each(['function error', 'negative response', 'thrown request'])('uses the same complete payload for direct fallback after %s', async failure => {
      if (failure === 'function error') delivery.invoke.mockResolvedValue({ data: null, error: { message: 'Fixture relay down' } });
      else if (failure === 'negative response') delivery.invoke.mockResolvedValue({ data: { ok: false }, error: null });
      else delivery.invoke.mockRejectedValue(new Error('Fixture relay unavailable'));
      const view = open(); fireEvent.change(view.getByRole('textbox'), { target: { value: 'The report route did not respond.' } }); await send(view);
      expect(delivery.insert).toHaveBeenCalledExactlyOnceWith(delivery.invoke.mock.calls[0][1].body);
      expect(view.getByText(surface.success)).toBeInTheDocument();
    });

    it('keeps typed details after both delivery paths fail, then allows a successful retry', async () => {
      delivery.invoke.mockRejectedValue(new Error('Fixture relay unavailable'));
      delivery.insert.mockResolvedValue({ error: { message: 'Fixture insert unavailable' } });
      const view = open(); fireEvent.change(view.getByRole('textbox'), { target: { value: 'My drafted player disappeared.' } }); await send(view);
      expect(view.queryByText(surface.success)).toBeNull();
      expect(view.getByText('Something went wrong. Try again.')).toBeInTheDocument();
      expect(view.getByRole('textbox')).toHaveValue('My drafted player disappeared.');
      delivery.invoke.mockResolvedValue({ data: { ok: true }, error: null }); await send(view);
      expect(delivery.invoke).toHaveBeenCalledTimes(2); expect(view.getByText(surface.success)).toBeInTheDocument();
    });

    it('gives focus back to the Report a problem button when the form closes', async () => {
      // Release BA: the button is not a DialogTrigger, so without the component's own
      // onCloseAutoFocus Radix restores nothing and focus falls to the page body.
      const view = render(surface.page());
      const button = view.getByRole('button', { name: 'Report a problem' });
      button.focus();
      fireEvent.click(button);
      expect(view.getByRole('dialog')).toBeInTheDocument();
      expect(document.activeElement).not.toBe(button);
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      await act(async () => { vi.advanceTimersByTime(50); });
      expect(view.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(button);
    });

    it('keeps the send control disabled while the actual relay request is pending', async () => {
      let resolveRelay!: (value: unknown) => void;
      delivery.invoke.mockImplementation(() => new Promise(resolve => { resolveRelay = resolve; }));
      const view = open(); fireEvent.change(view.getByRole('textbox'), { target: { value: 'The board stopped responding.' } });
      const sendButton = view.getByRole('button', { name: surface.submit });
      await send(view);
      expect(delivery.invoke).toHaveBeenCalledTimes(1);
      expect(sendButton).toBeDisabled();
      await act(async () => { resolveRelay({ data: { ok: true }, error: null }); });
      expect(view.getByText(surface.success)).toBeInTheDocument();
    });
  });
}

describe('game report chips', () => {
  const chipsOf = (page: Parameters<typeof render>[0]) => {
    const view = render(page);
    fireEvent.click(view.getByRole('button', { name: 'Report a problem' }));
    return view;
  };
  it('offers Duplicate question by default and drops it when the page passes the sitewide list', () => {
    const quiz = chipsOf(<ReportQuestion gameType="quiz-board" />);
    expect(quiz.getByRole('button', { name: 'Duplicate question' })).toBeInTheDocument();
    cleanup();
    const sim = chipsOf(<ReportQuestion gameType="soccer-career" kinds={REPORT_KINDS_SITEWIDE} />);
    expect(sim.queryByRole('button', { name: 'Duplicate question' })).toBeNull();
    for (const kind of REPORT_KINDS_SITEWIDE) expect(sim.getByRole('button', { name: kind })).toBeInTheDocument();
  });
});

it('routes a footer report to a selected game on both paths without reading the current career', async () => {
  window.history.replaceState({}, '', '/club-manager');
  const read = vi.fn(() => ({ season: 7 }));
  const unregister = registerClubManagerReport(read);
  try {
    delivery.invoke.mockRejectedValue(new Error('offline'));
    const view = render(<ReportSiteIssue />);
    fireEvent.click(view.getByRole('button', { name: 'Report a problem' }));
    const games = view.getByRole('combobox', { name: 'Affected game' }) as HTMLSelectElement;
    const options = Array.from(games.options, opt => opt.value);
    expect(options).toHaveLength(CATEGORIES.flatMap(group => group.games).length + 6);
    expect(new Set(options).size).toBe(options.length);
    expect(options.every(game => game.length <= 50 && !game.includes('/'))).toBe(true);
    expect(options).toContain('pack-battle');
    fireEvent.change(games, { target: { value: 'soccer-career' } });
    fireEvent.change(view.getByRole('textbox'), { target: { value: 'Reopen the youth season' } });
    await act(async () => { fireEvent.click(view.getByRole('button', { name: 'Send report' })); });
    const payload = delivery.invoke.mock.calls[0][1].body;
    expect(payload).toMatchObject({ game_type: 'soccer-career', game_context: {
      source: 'footer-report-button', path: '/club-manager', diagnostics: { browser: expect.any(String) },
    } });
    expect(read).not.toHaveBeenCalled();
    expect(payload.game_context).not.toHaveProperty('clubManagerSeason');
    expect(delivery.insert).toHaveBeenCalledExactlyOnceWith(payload);
  } finally { unregister(); }
});
