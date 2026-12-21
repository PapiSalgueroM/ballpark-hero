import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { planKey } from '@/lib/tradeShortlist';
import type { FinderTarget } from '@/lib/tradeFinder';
import TradeTargetFinder from './TradeTargetFinder';

const player = (id: string) => ({ id, name: id, pos: 'F', ovr: 82, age: 25, salary: 3, years: 2 });
const key = planKey('save', 'A');
function setup() {
  const league = { teams: { A: [player('Captain'), player('Reserve')], B: [player('Wing'), player('Forward')] }, season: 2026 };
  const accept = vi.fn(() => true);
  const quote = vi.fn((id: string, target: FinderTarget) => [{
    ...target, playerName: target.playerId, playerPos: 'F', playerOvr: 82, playerAge: 25,
    playerSalary: 3, playerYears: 2, gain: id === 'Captain' ? 15 : 4, sweeten: target.playerId === 'Forward',
  }]);
  const props = { league, desk: null, myTeam: 'A', saveKey: 'save', label: (name: string) => name,
    roster: (players: ReturnType<typeof player>[]) => players, blocked: () => false, quote, accept };
  const view = render(<TradeTargetFinder {...props} />);
  const panel = within(view.getByRole('region', { name: 'Target a player' }));
  const click = (name: string) => fireEvent.click(panel.getByRole('button', { name }));
  click('Target a player');
  return { panel, click, accept, quote, view, props };
}

afterEach(() => { vi.restoreAllMocks(); cleanup(); localStorage.clear(); });

describe('Comparing targeted deals', () => {
  it('keeps protected players out of both searches, retains filters and never writes to the league during review', () => {
    localStorage.setItem('save', 'original');
    const { panel, click, quote, accept } = setup();
    click('Shortlist Wing from B');
    click('Shortlist Forward from B');
    fireEvent.click(panel.getByText(/Protect players/));
    fireEvent.click(panel.getByLabelText('Protect Captain'));
    click('Target a player');
    click('Target a player');
    click('Compare shortlist');
    expect(quote.mock.calls.map(([id]) => id)).toEqual(['Reserve', 'Reserve']);
    expect(panel.getByText(/2 of 2 targets/)).toBeVisible();
    fireEvent.click(panel.getByLabelText('Keep all picks'));
    expect(panel.getByText(/1 of 2 targets/)).toBeVisible();
    click('Review best deal for Wing');
    expect(panel.getByText('Reserve')).toBeVisible();
    expect(panel.queryByText('Captain')).toBeNull();
    click('All deals');
    click('Compare targets');
    expect(panel.getByLabelText('Keep all picks')).toBeChecked();
    click('All targets');
    click('Check deals for Wing from B');
    expect(quote.mock.calls.map(([id]) => id)).toEqual(['Reserve', 'Reserve', 'Reserve']);
    expect(accept).not.toHaveBeenCalled();
    expect(localStorage.getItem('save')).toBe('original');
  });

  it('rechecks the browser lists even if the storage event has not arrived', () => {
    const { click, panel, accept } = setup();
    click('Shortlist Wing from B');
    click('Compare shortlist');
    click('Review best deal for Wing');
    localStorage.setItem(key, JSON.stringify({ targets: ['Wing'], protected: ['Captain'] }));
    click('Confirm trade');
    expect(panel.getByText(/Reload before making a trade/)).toBeVisible();
    expect(accept).not.toHaveBeenCalled();
  });

  it('refuses stale quotes and empty rosters without booking a trade', () => {
    localStorage.setItem(key, JSON.stringify({ targets: ['Wing'], protected: ['Captain', 'Reserve'] }));
    const { click, panel, quote, view, props } = setup();
    click('Compare shortlist');
    expect(panel.getByText(/No players available/)).toBeVisible();
    expect(quote).not.toHaveBeenCalled();
    fireEvent.click(panel.getByLabelText('Protect Reserve'));
    click('Compare shortlist');
    click('Review best deal for Wing');
    view.rerender(<TradeTargetFinder {...props} desk={{ updated: true }} />);
    expect(panel.queryByText('Confirm trade')).toBeNull();
    expect(panel.getByText(/The league changed/)).toBeVisible();
  });

  it('shows failed preference writes and preserves the previous list', () => {
    localStorage.setItem(key, JSON.stringify({ targets: ['Wing'] }));
    const { click, panel } = setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    click('Shortlist Forward from B');
    expect(panel.getByRole('alert')).toHaveTextContent('Unable to save');
    expect(panel.getByRole('button', { name: 'Shortlist Forward from B' })).toHaveAttribute('aria-pressed', 'false');
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ targets: ['Wing'] });
  });
});
