import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildReportContext, registerGameScreenReport } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';
import { createLeague, SAVE_KEY } from '@/lib/aussieRulesLeague';
import AussieRulesLeagueBoard from '@/components/aussie-rules-manager/AussieRulesLeagueBoard';
import AussieRulesManagerBoard from '@/components/aussie-rules-manager/AussieRulesManagerBoard';
import { fetchSquadPool, FORMATIONS } from '@/lib/squadDeal';
import { useSquadDeal } from '@/hooks/useSquadDeal';
import type { Player } from '@/types/game';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/lib/squadDeal', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/squadDeal')>(), fetchSquadPool: vi.fn(),
}));

const visit = (path: string) => window.history.replaceState({}, '', path);
beforeEach(() => { localStorage.clear(); visit('/aussie-rules-manager'); });
afterEach(() => { cleanup(); localStorage.clear(); visit('/'); vi.restoreAllMocks(); vi.useRealTimers(); });

it('checks consent and route before reading, survives a throwing reader and drops a stale mount', () => {
  const stale = registerGameScreenReport('squad-deal', () => ({ phase: 'done' }));
  const read = vi.fn(() => ({ phase: 'draft' }));
  const release = registerGameScreenReport('squad-deal', read);
  stale();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
  visit('/squad-deal/?hidden=secret');
  expect(buildReportContext({}, 'footer-report-button', true, 'club-manager')).not.toHaveProperty('gameScreen');
  for (const source of ['game-report-button', 'footer-report-button'] as const) {
    expect(buildReportContext({}, source, false)).not.toHaveProperty('gameScreen');
  }
  expect(read).not.toHaveBeenCalled();
  expect(buildReportContext({}, 'footer-report-button', true, 'squad-deal').gameScreen).toEqual({ phase: 'draft' });
  read.mockImplementationOnce(() => { throw Error('private'); });
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
  release();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
});

it('shows the last full league action without disclosing names or writing the save on submit', () => {
  const season = createLeague(934732, 'club-04', 'afl2026', true)!;
  localStorage.setItem(SAVE_KEY, JSON.stringify(season));
  const view = render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
  fireEvent.click(view.getByText('Next match', { selector: 'div' }).closest('button')!);
  fireEvent.click(view.container.querySelector('[data-arl-prepare="rest"]')!);
  fireEvent.click(view.container.querySelector('[data-arl-playmatch]')!);
  const bytes = localStorage.getItem(SAVE_KEY);
  const report = buildReportContext({}, 'footer-report-button', true, 'aussie-rules-manager');
  expect(report.gameScreen).toEqual({
    mode: 'league', phase: 'report', panel: 'match', season: 1, stage: 'homeAway', round: 1,
    quartersPlayed: 4, action: 'playMatch', applied: true, saveNotice: false,
  });
  expect(gameScreenSummary('site', report)).toMatchObject({ heading: 'Full league · Full time', details: 'Season 1 · Round 1 · 4/4 quarters played · Play match' });
  expect(JSON.stringify(report)).not.toMatch(/club-04|934732|p-153/);
  expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
  view.unmount();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
  render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
  expect(buildReportContext().gameScreen).not.toHaveProperty('action');
});

it('distinguishes the ten-round game, clears on reset and never includes the lineup', () => {
  const view = render(<AussieRulesManagerBoard />);
  fireEvent.click(view.container.querySelector('[data-arm-club="club-0"]')!);
  fireEvent.click(view.container.querySelector('[data-arm-prepare="train"]')!);
  expect(buildReportContext().gameScreen).toEqual({
    mode: 'legacy', phase: 'quarter', panel: 'match', round: 1, quartersPlayed: 0,
    action: 'prepare', applied: true, saveNotice: false,
  });
  expect(gameScreenSummary('aussie-rules-manager', buildReportContext())?.heading).toBe('Ten-round league · Quarter');
  fireEvent.click(view.getByRole('button', { name: 'New season' }));
  fireEvent.click(view.getByRole('button', { name: 'Start a new season' }));
  expect(buildReportContext().gameScreen).toEqual({ mode: 'legacy', phase: 'menu', saveNotice: false });
});

it('captures only the active draft and handles an interrupted banker call and a failed retry', async () => {
  visit('/squad-deal');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let id = 0;
  const pool = FORMATIONS[0].slots.flatMap(slot => Array.from({ length: 14 }, () => ({
    name: 'Private player ' + ++id, position: slot.allowed[0], club: 'Fixture team', nationality: 'Fixture nation',
    marketValue: 40, league: 'Premier League', goals: 0, assists: 0, kitNumber: null, age: 25, difficulty: 'easy',
  } as Player)));
  vi.mocked(fetchSquadPool).mockResolvedValue(pool);
  const { result } = renderHook(useSquadDeal);
  await act(async () => { await result.current.startDraft(); });
  act(() => result.current.selectSlot(0));
  act(() => result.current.pickBox(0));
  for (let i = 1; i <= result.current.opensThisRound; i++) act(() => result.current.toggleSelect(i));
  act(() => result.current.reveal());
  act(() => result.current.requestOffer());
  const report = buildReportContext();
  expect(report.gameScreen).toMatchObject({
    phase: 'draft', slot: 1, action: 'requestOffer', step: 'offer', calling: true, filled: 0, opened: 3,
  });
  expect(gameScreenSummary('squad-deal', report)?.details).toContain('Waiting for banker');
  expect(JSON.stringify(report)).not.toMatch(/Private player|Fixture team|Fixture nation/);
  act(() => result.current.rejectDeal());
  expect(result.current.slotPhase).toBe('offer');
  act(() => result.current.restart());
  act(() => { vi.advanceTimersByTime(1500); });
  expect(result.current.offer).toBeNull();
  vi.mocked(fetchSquadPool).mockResolvedValue([]);
  await act(async () => { await result.current.startDraft(); });
  const after = buildReportContext();
  expect(after.gameScreen).toEqual({
    phase: 'config', era: 'current', topic: 'all', formation: '4-3-3', filled: 0, loadError: true, unavailable: true,
  });
  expect(gameScreenSummary('site', after)?.details).toContain('Topic unavailable');
});

it('ignores stale paths, unknown stages, unsafe keys and invalid counts in the queue', () => {
  const context = { path: '/squad-deal', gameScreen: { phase: 'draft', filled: 99, action: '__proto__', slot: -2 } };
  expect(gameScreenSummary('aussie-rules-manager', context)).toBeNull();
  expect(gameScreenSummary('site', context)?.details).toBe('');
  context.gameScreen.phase = 'constructor';
  expect(gameScreenSummary('site', context)).toBeNull();
  expect(gameScreenSummary('site', { path: '/aussie-rules-manager', gameScreen: { mode: 'league', phase: 'prepare', action: 'lineup', applied: false, saveNotice: true } })?.details)
    .toBe('Edit lineup did not apply · Storage notice shown');
});
