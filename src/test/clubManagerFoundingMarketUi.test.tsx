import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CustomClubForm } from '@/components/club-manager/CustomClubForm';
import FoundingMarketScreen from '@/components/club-manager/FoundingMarketScreen';
import { customBoardPreview, ensureAllEraRosters, SAVE_KEY, loadCareer, registerCustomClub, startCareer, trimCareer, type CustomClubSpec } from '@/lib/clubManager';
import { levelFrom, postsScore } from '@/lib/clubManagerStart';
import { openFoundingMarket } from '@/lib/clubManagerFoundingMarket';
import * as historical from '@/data/clubManagerHistoricalSquads';
import { DEFENCES_2015 } from '@/data/clubManagerBackLines2015';
import { FRANCE_2015 } from '@/data/clubManagerFrance2015';
import { CAREER_RULES, useClubManager } from '@/hooks/useClubManager';

vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordStreakDay: vi.fn() }));
const spec: CustomClubSpec = {
  name: 'Birch Town', stadium: 'Birch Park', leagueId: 'premier', identity: 'balanced', budgetTier: 'mid',
  crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'BT' },
  replacedClub: '',
};
spec.replacedClub = customBoardPreview(spec, 'now').replaced!;
const open = () => openFoundingMarket(spec, 'now', 150, undefined, CAREER_RULES)!;
function ready() {
  let market = open();
  for (const roles of [...market.formation.slots.map(s => s.allowed as string[]), ['GK'], ['CB'], ['CM'], ['ST']]) {
    const p = market.offers.find(o => roles.includes(o.position) && o.fee <= 8 && !market.refusal(o))!;
    market = market.sign(p)!;
  }
  expect(market.ready).toBe(true);
  return market;
}
afterEach(() => {
  cleanup();
  registerCustomClub(null);
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('Club Manager empty squad setup', () => {
  // Load the shared rosters before a case can install a historical roster
  // override. A slow import must never resume after that case's cleanup.
  beforeAll(ensureAllEraRosters);

  it('keeps generated clubs as the default, checks whole amounts, and passes funds separately from the club', () => {
    const onCreate = vi.fn(), onBuild = vi.fn();
    render(<CustomClubForm leagueName="Premier League" leagueId="premier" onBack={vi.fn()} onBuild={onBuild} onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText('Club name'), { target: { value: spec.name } });
    expect(screen.getByText('Found the club')).toBeEnabled();
    fireEvent.click(screen.getByText('Start empty'));
    expect(screen.queryByText('Edit starting squad')).toBeNull();
    const funds = screen.getByLabelText('Budget (£m)');
    for (const invalid of ['', '1.5', '0', '1001', '1e2', '1', '7']) {
      fireEvent.change(funds, { target: { value: invalid } });
      expect(screen.getByText('Next')).toBeDisabled();
    }
    fireEvent.change(funds, { target: { value: '8' } });
    expect(screen.getByText('Next')).toBeEnabled();
    fireEvent.change(funds, { target: { value: '125' } });
    fireEvent.click(screen.getByText('Next'));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({ name: spec.name }), 125);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('checks the cost of a full formation before a manager can spend anything', () => {
    const club = { ...spec, leagueId: 'ligue12015', identity: 'lowblock' as const };
    club.replacedClub = customBoardPreview(club, 'era2015').replaced!;
    // The original Ligue 1 market had no affordable Angers and Nantes depth.
    // Replay that edition for the £9.1m warning, then test the new market below.
    const latest = historical.latestSquads;
    vi.spyOn(historical, 'latestSquads').mockImplementation(era => era === 'era2015' ? DEFENCES_2015 : latest(era));
    const market = openFoundingMarket(club, 'era2015', 9, undefined, CAREER_RULES)!;
    const back = vi.fn();
    render(<FoundingMarketScreen initial={market} onBack={back} onStart={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('£9.1m');
    expect(screen.getByRole('alert')).toHaveTextContent('£10m');
    expect(screen.queryByRole('button', { name: /^Sign / })).toBeNull();
    fireEvent.click(screen.getByText('Edit budget'));
    expect(back).toHaveBeenCalledOnce();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('can afford the same low block with the extra 2015 registrations', () => {
    const club = { ...spec, leagueId: 'ligue12015', identity: 'lowblock' as const };
    club.replacedClub = customBoardPreview(club, 'era2015').replaced!;
    const latest = historical.latestSquads;
    vi.spyOn(historical, 'latestSquads').mockImplementation(era => era === 'era2015' ? FRANCE_2015 : latest(era));
    const market = openFoundingMarket(club, 'era2015', 9, undefined, CAREER_RULES)!;
    render(<FoundingMarketScreen initial={market} onBack={vi.fn()} onStart={vi.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByText('Show budget picks'));
    expect(screen.getByText(/15 more signings for £7.5m/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Sign / })[0]).toBeEnabled();
    expect(screen.getByText('Squad (0)')).toBeInTheDocument();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('shows affordable picks, keeps the manager in charge and allows a full refund', () => {
    const market = openFoundingMarket(spec, 'now', 8, undefined, CAREER_RULES)!;
    render(<FoundingMarketScreen initial={market} onBack={vi.fn()} onStart={vi.fn()} />);
    fireEvent.click(screen.getByText('Show budget picks'));
    expect(screen.getByText('Squad (0)')).toBeInTheDocument();
    expect(screen.getByText(/15 more signings for £7.5m/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Sign / })[0]);
    expect(screen.getByText(/14 more signings for £7m/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Squad (1)'));
    fireEvent.click(screen.getByRole('button', { name: /^Remove / }));
    expect(screen.getByText(/15 more signings for £7.5m/)).toBeInTheDocument();
    expect(screen.getByText('Show budget picks')).toBeInTheDocument();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('lets a manager recover from overspending without restarting', () => {
    const market = openFoundingMarket(spec, 'now', 8, undefined, CAREER_RULES)!;
    const player = market.offers.find(p => !market.refusal(p) && p.fee >= 4 && p.fee <= 6)!;
    render(<FoundingMarketScreen initial={market.sign(player)!} onBack={vi.fn()} onStart={vi.fn()} />);
    fireEvent.click(screen.getByText('Review squad'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove ' + player.name }));
    expect(screen.getByText('Show budget picks')).toBeInTheDocument();
    expect(screen.getByText('Squad (0)')).toBeInTheDocument();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('reopens the club with its budget and drops empty mode when choosing a generated squad', () => {
    const onBuild = vi.fn(), onCreate = vi.fn();
    render(<CustomClubForm leagueName="Premier League" leagueId="premier" initialClub={spec}
      initialFunds={179} onBack={vi.fn()} onBuild={onBuild} onCreate={onCreate} />);
    expect(screen.getByLabelText('Budget (£m)')).toHaveValue('179');
    expect(screen.getByLabelText('Club name')).toHaveValue(spec.name);
    fireEvent.click(screen.getByText('24 players'));
    fireEvent.click(screen.getByText('Found the club'));
    expect(onBuild).not.toHaveBeenCalled();
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ name: spec.name, stadium: spec.stadium, crest: spec.crest }));
  });

  it('keeps the query when a different position or price filter hides a player', () => {
    const club = { ...spec, name: 'Rowan Borough', leagueId: 'premier2010' };
    club.replacedClub = customBoardPreview(club, 'era2010').replaced!;
    const market = openFoundingMarket(club, 'era2010', 150, undefined, CAREER_RULES)!;
    render(<FoundingMarketScreen initial={market} onBack={vi.fn()} onStart={vi.fn()} />);
    const find = screen.getByLabelText('Search players or clubs');
    fireEvent.change(find, { target: { value: 'Yaya Toure' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search all positions' }));
    expect(screen.getByLabelText('Position')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Show all prices' }));
    expect(find).toHaveValue('Yaya Toure');
    const article = screen.getByText('Yaya Touré').closest('article');
    expect(article).toHaveTextContent('Manchester City');
    expect(article).toHaveTextContent('wants to stay at a bigger club');
    expect(screen.queryByRole('button', { name: 'Sign Yaya Touré' })).toBeNull();
    expect(screen.getByText('Squad (0)')).toBeEnabled();
    fireEvent.change(find, { target: { value: 'no such player' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(find).toHaveValue('');
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('finds a recorded secondary role in the same market that fills the starting eleven', () => {
    const club = { ...spec, leagueId: 'premier2010' };
    club.replacedClub = customBoardPreview(club, 'era2010').replaced!;
    const market = openFoundingMarket(club, 'era2010', 150, undefined, CAREER_RULES)!;
    const player = market.offers.find(p => p.name === 'Gaetano Berardi')!;
    expect(player.position).toBe('RB');
    expect(player.positions).toContain('RM');
    expect(Object.isFrozen(player.positions)).toBe(true);
    render(<FoundingMarketScreen initial={market} onBack={vi.fn()} onStart={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'RM' } });
    fireEvent.change(screen.getByLabelText('Search players or clubs'), { target: { value: 'Berardi' } });
    expect(screen.getByText('Gaetano Berardi').closest('article')).toHaveTextContent(/Also plays .*RM/);
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'GK' } });
    fireEvent.change(screen.getByLabelText('Search players or clubs'), { target: { value: 'Berardi' } });
    expect(screen.queryByText('Gaetano Berardi')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^RM open/ }));
    fireEvent.change(screen.getByLabelText('Search players or clubs'), { target: { value: 'Berardi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign Gaetano Berardi' }));
    expect(screen.getByText('Squad (1)')).toBeEnabled();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('lets the manager shop out of order, then suggests the first vacancy again', () => {
    const market = openFoundingMarket({ ...spec, identity: 'tikitaka' }, 'now', 150, undefined, CAREER_RULES)!;
    render(<FoundingMarketScreen initial={market} onBack={vi.fn()} onStart={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Search players or clubs'), { target: { value: 'missing' } });
    const slot = screen.getByRole('button', { name: /^RW open/ });
    fireEvent.click(slot);
    expect(screen.getByLabelText('Search players or clubs')).toHaveValue('');
    expect(slot).toHaveAttribute('aria-pressed', 'true');
    const offer = screen.getAllByRole('button', { name: /^Sign / })[0];
    expect(offer.closest('article')).toHaveTextContent('RW ·');
    fireEvent.click(offer);
    expect(screen.getByText('Squad (1)')).toBeEnabled();
    expect(screen.getByLabelText('Position')).toHaveValue('next');
    expect(screen.getByRole('button', { name: /^GK open/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Start career')).toBeDisabled();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('keeps a draft out of storage and supports position search, removal and cancelling an exit', () => {
    const back = vi.fn(), start = vi.fn();
    render(<FoundingMarketScreen initial={open()} onBack={back} onStart={start} />);
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'ST' } });
    const button = screen.getAllByRole('button', { name: /^Sign / })[0];
    expect(button.closest('article')).toHaveTextContent('ST ·');
    const name = button.getAttribute('aria-label')!.slice(5);
    fireEvent.change(screen.getByLabelText('Search players or clubs'), { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign ' + name }));
    fireEvent.click(screen.getByText('Club setup'));
    fireEvent.click(screen.getByText('Keep building'));
    expect(back).not.toHaveBeenCalled();
    expect(screen.getByText('Start career')).toBeDisabled();
    fireEvent.click(screen.getByText('Squad (1)'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove ' + name }));
    expect(screen.getByText('Squad (0)')).toBeEnabled();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });

  it('preserves spending, the wage cap and the unranked mark through the real hook even on Impossible', async () => {
    const { result } = renderHook(() => useClubManager());
    await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
    act(() => { expect(result.current.confirmFoundingMarket(open())).toBe(false); });
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    const market = ready();
    act(() => { expect(result.current.confirmFoundingMarket(market, { level: 'legend' })).toBe(true); });
    expect(result.current.phase).toBe('hub');
    await waitFor(() => expect(localStorage.getItem(SAVE_KEY)).toBeTruthy());
    const held = loadCareer()!;
    expect(held.budget).toBe(market.budget);
    expect(held.wageCap).toBe(market.wageCap);
    expect(held.boardObjectives?.find(o => o.id === 'league')).toMatchObject(market.leagueTarget!);
    expect(held.squad.map(p => p.name)).toEqual(market.players.map(p => p.name));
    expect(levelFrom(held)).toBe('legend');
    expect(postsScore(held)).toBe(false);
  });

  it('will not overwrite the career another tab started while the manager was shopping', async () => {
    const { result } = renderHook(() => useClubManager());
    await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
    const draft = ready();
    const other = JSON.stringify(trimCareer(startCareer('Everton')));
    localStorage.setItem(SAVE_KEY, other);
    act(() => { expect(result.current.confirmFoundingMarket(draft)).toBe(false); });
    expect(result.current.career).toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).toBe(other);
  });
});

it('quotes a legal Korean squad even when one local player costs more than the opening budget', () => {
  const club = { ...spec, leagueId: 'kleague1', identity: 'lowblock' as const };
  club.replacedClub = customBoardPreview(club, 'now').replaced!;
  const draft = openFoundingMarket(club, 'now', 8, undefined, CAREER_RULES)!;
  const dear = draft.offers.find(p => p.name === 'Min-jae Kim')!;
  expect(dear.foreign).toBe(false);
  expect(draft.refusal(dear)).toBeTruthy();
  expect(draft.sign(dear)).toBeNull();
  render(<FoundingMarketScreen initial={draft} onBack={vi.fn()} onStart={vi.fn()} />);
  expect(screen.getByText(/at least 10 from South Korea/)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('£41m');
  expect(screen.queryByRole('button', { name: /^Sign / })).toBeNull();
  expect(draft.budget).toBe(8);
  expect(localStorage.getItem(SAVE_KEY)).toBeNull();
});

it('shows the actual starting rating, spare keeper and wage room before committing', () => {
  const draft = ready();
  const xi = draft.players.filter(p => draft.starters.includes(p.name));
  const rating = Math.round(xi.reduce((sum, p) => sum + p.rating, 0) / 11 * 10) / 10;
  render(<FoundingMarketScreen initial={draft} onStart={vi.fn()} onBack={vi.fn()} />);
  expect(screen.getByText('Starting XI ' + rating + ' OVR · £' + (draft.wageCap - draft.wages) + 'k left per week')).toBeVisible();
  expect(screen.getByText('Bench · 3 outfield · 1 keeper')).toBeVisible();
  expect(screen.getByText('Board target').parentElement).toHaveTextContent(draft.leagueTarget!.label);
  expect(localStorage.getItem(SAVE_KEY)).toBeNull();
});
