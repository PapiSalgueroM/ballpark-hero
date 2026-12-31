import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import MlbFrontOfficeBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NbaFrontOfficeBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { capRoom, initLeague } from '@/lib/frontOffice';
import { initMlbLeague, mlbCapRoom } from '@/lib/mlbFrontOffice';
import { initNbaLeague, nbaCapRoom } from '@/lib/nbaFrontOffice';
import { initNhlLeague, nhlCapRoom } from '@/lib/nhlFrontOffice';
import { openNflDesk } from '@/lib/nflGmDesk';
import { openMlbDesk } from '@/lib/mlbGmDesk';
import { keyedRng } from '@/lib/keyedRng';
import type { FinderPlayer } from '@/lib/tradeFinder';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const sports = [
  { sport: 'NFL', Board: FrontOfficeBoard, key: 'front-office-save-v1', init: initLeague, limit: 'Cap room', room: capRoom },
  { sport: 'NBA', Board: NbaFrontOfficeBoard, key: 'nba-front-office-save-v1', init: initNbaLeague, limit: 'Cap room', room: nbaCapRoom },
  { sport: 'NHL', Board: NhlFrontOfficeBoard, key: 'nhl-front-office-save-v1', init: initNhlLeague, limit: 'Cap room', room: nhlCapRoom },
  { sport: 'MLB', Board: MlbFrontOfficeBoard, key: 'mlb-front-office-save-v1', init: initMlbLeague, limit: 'Payroll room', room: mlbCapRoom },
];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Trade Finder with the real Front Office trade engines', () => {
  it('refuses target quotes after the NFL desk deadline without touching the league', () => {
    const league = initLeague(keyedRng('closed-targets'));
    const team = Object.keys(league.teams)[0];
    const gm = openNflDesk(league, team);
    league.week = 11;
    const key = 'front-office-save-v1';
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0, gm }));
    const view = render(<FrontOfficeBoard />);
    fireEvent.click(view.getByText('Trades'));
    const before = localStorage.getItem(key);
    fireEvent.click(view.getByText('Target a player'));
    const panel = within(view.getByRole('region', { name: 'Target a player' }));
    fireEvent.click(panel.getAllByRole('button', { name: /^Check deals/ })[0]);
    expect(panel.getByText(/^Trading is closed/)).toBeVisible();
    expect(panel.queryByRole('button', { name: /^Review trade/ })).toBeNull();
    expect(localStorage.getItem(key)).toBe(before);
  });

  it.each(sports)('$sport finds a named target, reviews the exact swap and persists both clubs', ({ sport, Board, key, init, limit, room }) => {
    const league = init(keyedRng('targets-' + sport));
    const [team, partner] = Object.keys(league.teams);
    const outgoing = league.teams[team].players[0];
    const incoming = league.teams[partner].players[0];
    Object.assign(outgoing, { age: 21, ovr: 99, years: 3, out: 0 });
    Object.assign(incoming, { name: 'René Ortiz', age: 32, ovr: 67, years: 2, salary: outgoing.salary, out: 0 });
    const gm = sport === 'NFL' ? openNflDesk(league as ReturnType<typeof initLeague>, team)
      : sport === 'MLB' ? openMlbDesk(league as ReturnType<typeof initMlbLeague>, team) : null;
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 4, seasonsPlayed: 5, draftClass: null, picksLeft: 0, gm }));
    const view = render(<Board />);
    fireEvent.click(view.getByText('Trades'));
    const before = localStorage.getItem(key);
    // The target must override the outgoing player selected in the ordinary finder.
    const shop = within(view.container.querySelector<HTMLElement>('[data-trade-shop-list]')!);
    fireEvent.click(shop.getAllByRole('button')[1]);
    fireEvent.click(view.getByText('Target a player'));
    const panel = within(view.getByRole('region', { name: 'Target a player' }));
    fireEvent.change(panel.getByLabelText('Target team'), { target: { value: partner } });
    fireEvent.change(panel.getByLabelText('Find a trade target'), { target: { value: 'rene ortiz' } });
    fireEvent.click(panel.getByRole('button', { name: 'Check deals for René Ortiz from ' + partner }));
    fireEvent.click(panel.getByLabelText('Keep all picks'));
    fireEvent.change(panel.getByLabelText('Rank packages by'), { target: { value: 'room' } });
    const name = 'Review trade for René Ortiz sending ' + outgoing.name;
    while (!panel.queryByRole('button', { name })) {
      const next = panel.getByRole('button', { name: 'Next' });
      expect(next).toBeEnabled();
      fireEvent.click(next);
    }
    fireEvent.click(panel.getByRole('button', { name }));
    expect(panel.getByText('Both clubs keep their picks')).toBeVisible();
    expect(panel.getByText(/Remaining salary/)).toBeVisible();
    fireEvent.click(panel.getByText('All deals'));
    fireEvent.click(panel.getByRole('button', { name }));
    const rooms = panel.getAllByText(new RegExp('^' + limit));
    expect(rooms).toHaveLength(2);
    expect(localStorage.getItem(key)).toBe(before);
    fireEvent.click(panel.getByText('Confirm trade'));
    expect(panel.getByText(/^Acquired René Ortiz/)).toBeVisible();
    const saved = JSON.parse(localStorage.getItem(key)!);
    expect(saved.titles).toBe(4);
    expect(saved.seasonsPlayed).toBe(5);
    for (const [index, id] of [team, partner].entries()) {
      const after = saved.league.teams[id];
      expect(after.players.filter((p: FinderPlayer) => p.id === (index ? outgoing.id : incoming.id))).toHaveLength(1);
      expect(after.players.some((p: FinderPlayer) => p.id === (index ? incoming.id : outgoing.id))).toBe(false);
      expect(after.picks).toEqual(league.teams[id].picks);
      const amount = room(after, saved.league.cap);
      expect(rooms[index].querySelector('b')).toHaveTextContent((amount < 0 ? '-' : '') + '$' + Math.abs(amount) + 'M');
    }
    view.unmount();
    const restored = render(<Board />);
    fireEvent.click(restored.getByText('Trades'));
    fireEvent.click(restored.getByText('Target a player'));
    fireEvent.change(restored.getByLabelText('Find a trade target'), { target: { value: 'rene ortiz' } });
    expect(restored.getByText(/^No matches\./)).toBeVisible();
  }, 25000);

  it.each(sports)('$sport searches multiple criteria, previews an offer and settles it', ({ sport, Board, key, init, limit, room }) => {
    const league = init(keyedRng(`finder-board-${sport}`));
    const team = Object.keys(league.teams)[0];
    const outgoing = league.teams[team].players[0];
    Object.assign(outgoing, { age: 21, ovr: 99, years: 3, out: 0 });
    const gm = sport === 'NFL' ? openNflDesk(league as ReturnType<typeof initLeague>, team)
      : sport === 'MLB' ? openMlbDesk(league as ReturnType<typeof initMlbLeague>, team) : null;
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 2, seasonsPlayed: 3, draftClass: null, picksLeft: 0, gm }));

    const view = render(<Board />);
    fireEvent.click(view.getByText('Trades'));
    const shop = view.container.querySelector<HTMLElement>('[data-trade-shop-list]')!;
    fireEvent.click(within(shop).getByText(`${outgoing.name} (${outgoing.pos})`, { exact: false }));
    const before = localStorage.getItem(key);
    fireEvent.click(view.getAllByTitle(/^Filter by /)[0]);
    expect(view.getByLabelText('Incoming position')).not.toHaveValue('');
    expect(view.getByLabelText('Rank offers by')).toHaveValue('fit');
    fireEvent.click(view.getByText('Clear filters'));
    const maximumAge = view.getByLabelText('Maximum age');
    fireEvent.change(maximumAge, { target: { value: '0' } });
    fireEvent.click(view.getByText('Shop him around the league'));
    expect(view.getByText(/^No offers match your filters\./)).toHaveAttribute('role', 'status');
    expect(view.container.querySelector('[data-trade-offer]')).toBeNull();

    fireEvent.change(maximumAge, { target: { value: '33' } });
    fireEvent.change(view.getByLabelText('Contract length'), { target: { value: 'multi' } });
    fireEvent.change(view.getByLabelText('Maximum remaining salary ($M)'), { target: { value: '120' } });
    fireEvent.change(view.getByLabelText('Maximum annual salary ($M)'), { target: { value: '40' } });
    fireEvent.change(view.getByLabelText('Minimum rating'), { target: { value: '75' } });
    fireEvent.change(view.getByLabelText('Rank offers by'), { target: { value: 'upside' } });
    fireEvent.click(view.getByText('Shop him around the league'));

    const offer = view.container.querySelector<HTMLElement>('[data-trade-offer]')!;
    expect(offer).toBeInTheDocument();
    const partner = offer.dataset.tradeOffer!;
    const receive = within(offer).getByText('You receive').parentElement!;
    const incoming = (league.teams[partner].players as FinderPlayer[]).find(p => within(receive).queryByText(p.name));
    expect(incoming).toBeDefined();
    expect(incoming!.age).toBeLessThanOrEqual(33);
    expect(incoming!.salary).toBeLessThanOrEqual(40);
    expect(incoming!.ovr).toBeGreaterThanOrEqual(75);
    expect(incoming!.years!).toBeGreaterThanOrEqual(2);
    expect(incoming!.years! * incoming!.salary).toBeLessThanOrEqual(120);
    fireEvent.click(within(offer).getByText(/^Remaining salary/));
    const schedule = within(offer).getByRole('table', { name: 'Salary remaining on both contracts' });
    expect(within(schedule).getByText('Total')).toBeVisible();
    expect(within(schedule).getByText(String(league.season))).toBeVisible();
    expect(within(offer).getByText('You send').parentElement).toHaveTextContent(outgoing.name);
    expect(within(receive).getByText(new RegExp(`${incoming!.years} years? left`))).toBeVisible();
    expect(within(offer).getByText('Projected role')).toBeVisible();
    expect(within(offer).getByText('Draft capital')).toBeVisible();
    if (sport === 'NFL') expect(within(offer).getAllByText(/^Trade dead money/)).toHaveLength(2);
    if (sport === 'MLB') expect(within(offer).getByText('Both clubs keep their picks')).toBeVisible();
    const quotedRooms = within(offer).getAllByText(new RegExp(`^${limit}`));
    expect(quotedRooms).toHaveLength(2);
    expect(localStorage.getItem(key)).toBe(before);

    fireEvent.click(within(offer).getByRole('button', { name: 'Accept' }));
    const saved = JSON.parse(localStorage.getItem(key)!);
    expect(saved.titles).toBe(2);
    expect(saved.seasonsPlayed).toBe(3);
    expect(saved.league.teams[team].players).toContainEqual(expect.objectContaining({ id: incoming!.id, salary: incoming!.salary, years: incoming!.years }));
    expect(saved.league.teams[partner].players).toContainEqual(expect.objectContaining({ id: outgoing.id }));
    for (const [index, id] of [team, partner].entries()) {
      const settled = room(saved.league.teams[id], saved.league.cap);
      const display = `${settled < 0 ? '-' : ''}$${Math.abs(settled)}M`;
      expect(quotedRooms[index].querySelector('b')).toHaveTextContent(display);
    }
  });
});
