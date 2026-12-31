import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { playerRecords } from '@/lib/clubManagerPlayerRecords';
import { HistoricalArrivals } from '@/components/club-manager/HistoricalArrivals';
import { aiDealPlayer, buildMarket, buyoutPackage, loanEligible, recordAiDeals, historicalArrivalSearch, marketForScreen, setHistoricalIntake, signHistoricalGraduate, startCareer, startNextSeason, wageBill, type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { clubPlayerSearch, type ClubSearchTarget } from '@/lib/clubPlayerSearch';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';

let career: CareerState;
let pool: MarketPlayer[];
let start2005: CareerState, start2010: CareerState, start2020: CareerState;
let opening2005: MarketPlayer[], opening2020: MarketPlayer[];
const path = location.href;
beforeAll(async () => {
  career = startCareer('Brentford');
  pool = marketForScreen(career).filter(p => !p.generated).sort((a, b) => b.rating - a.rating).slice(0, 101);
  expect(pool).toHaveLength(101);
  // Prepare each real market once. Cold roster imports and league generation
  // should not consume the test's interaction or rollover budget.
  await Promise.all([ensureEraRosters('era2005'), ensureEraRosters('era2010'), ensureEraRosters('era2020')]);
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.6);
  try {
    start2005 = startCareer('Barcelona', 'era2005');
    opening2005 = marketForScreen(start2005);
  } finally { rng.mockRestore(); }
  start2010 = startCareer('Barcelona', 'era2010');
  start2020 = { ...startCareer('Barcelona', 'era2020'), wageCap: 5000 };
  opening2020 = marketForScreen(start2020);
}, 60000);
afterEach(() => { cleanup(); window.history.replaceState({}, '', path); });

function openMarket(c: CareerState, market: MarketPlayer[], initialSearch?: ClubSearchTarget) {
  const noAction = () => { throw new Error('Search took a binding action'); };
  const offer = vi.fn();
  const arrivals = vi.fn();
  const app = render(<TransferScreen career={c} market={market} initialSearch={initialSearch} onReviewArrivals={arrivals}
    onOffer={noAction} onNegotiate={offer} onWalk={noAction} onDismissNegotiation={noAction}
    onClause={noAction} onLoan={noAction} onAcceptBid={noAction} onRejectBid={noAction}
    onSetStatus={noAction} onLoanOut={noAction} onProposeTerms={noAction} onBuyLoanee={noAction}
    onEndLoanEarly={noAction} onRecallLoanee={noAction} onSignFreeAgent={noAction} />);
  return { ...app, offer, arrivals };
}
const input = () => screen.getByRole('textbox', { name: 'Search player or club' });
const button = (label: string) => screen.getByRole('button', { name: label });
const search = (value: string) => fireEvent.change(input(), { target: { value } });

it('shows the reason and disables all offers for a recent signing, then rechecks a stale listing', () => {
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.6);
  let start: CareerState;
  try {
    start = { ...startCareer('Everton'), budget: 500 };
  } finally { rng.mockRestore(); }
  const target = buildMarket(start).find(m => m.club !== 'Arsenal' && !m.generated && m.age >= 18 &&
    m.age <= 23 && loanEligible(start, m) && buyoutPackage(m, start.season) && aiDealPlayer(start, m))!;
  const moved = recordAiDeals(start, [{ mp: target, to: 'Arsenal', fee: target.price }]);
  const deal = { name: target.name, from: target.club, to: 'Arsenal', season: start.season, week: start.week, fee: target.price };
  const state = { ...moved, transferLog: [...(moved.transferLog ?? []), deal] };
  const card = marketForScreen(state).find(p => p.name === target.name && p.club === 'Arsenal')!;
  expect(card.joinedThisSeason).toBe(true);
  const held = openMarket(state, [card]);
  search(target.name);
  expect(screen.getAllByText(/only joined Arsenal this season/)).toHaveLength(1);
  const heldTalk = screen.getByRole('button', { name: /^Talk · £/ });
  expect(heldTalk).toBeDisabled();
  expect(screen.getByRole('button', { name: /^Clause / })).toBeDisabled();
  expect(screen.getByRole('button', { name: /^Loan £/ })).toBeDisabled();
  fireEvent.click(heldTalk);
  expect(held.offer).not.toHaveBeenCalled();
  held.unmount();
  const available = openMarket(moved, [card]);
  search(target.name);
  expect(screen.queryByText(/only joined Arsenal/)).toBeNull();
  const talk = screen.getByRole('button', { name: /^Talk ·/ });
  expect(talk).toBeEnabled();
  expect(screen.getByRole('button', { name: /^Clause / })).toBeEnabled();
  fireEvent.click(talk);
  expect(available.offer).toHaveBeenCalledOnce();
});

it('matches accents, reordered words, apostrophes and player plus club without guessing another player', () => {
  expect(clubPlayerSearch('junior vini').matches('Vinícius Júnior')).toBe(true);
  expect(clubPlayerSearch('O’Neill').matches("O'Neill")).toBe(true);
  expect(clubPlayerSearch('Madrid Mbappe').matches('Kylian Mbappé', 'Real Madrid')).toBe(true);
  expect(clubPlayerSearch('Madrid Mbappe').matches('Kylian Mbappé', 'Paris')).toBe(false);
});

describe('Buy market pagination', () => {
  let original: string;
  let market: ReturnType<typeof openMarket>;
  let prev: HTMLElement, next: HTMLElement;

  beforeEach(() => {
    original = JSON.stringify(career);
    market = openMarket(career, pool);
    // Locate the pager once during initial render. Accessible-name queries
    // across every action on all 50 rows dominated the interaction budget.
    const pager = within(screen.getByRole('navigation', { name: 'Market results' }));
    prev = pager.getByRole('button', { name: 'Previous players' });
    next = pager.getByRole('button', { name: 'Next players' });
  });

  it('reaches the last legal listing beyond 50 and starts a fresh query on the first page', () => {
    const range = (text: string) => screen.getByText(text, { selector: 'p[aria-live]' });
    const listing = { selector: '[data-market-name]' };
    expect(prev).toBeDisabled();
    expect(screen.queryByText(pool[100].name, listing)).toBeNull();
    fireEvent.click(next);
    expect(range('51 to 100 of 101')).toBeVisible();
    fireEvent.click(next);
    expect(next).toBeDisabled();
    expect(range('101 of 101')).toBeVisible();
    expect(screen.getByText(pool[100].name, listing)).toBeVisible();
    fireEvent.click(prev);
    expect(range('51 to 100 of 101')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Search player or club', { selector: 'input' }), { target: { value: pool[0].name } });
    expect(screen.getByText(pool[0].name, listing)).toBeVisible();
    fireEvent.click(button('Clear search'));
    expect(range('1 to 50 of 101')).toBeVisible();
    expect(market.offer).not.toHaveBeenCalled();
    expect(JSON.stringify(career)).toBe(original);
  });
});

it('separates hidden players from absent ones and sends only search counts through optional reports', () => {
  window.history.replaceState({}, '', '/club-manager');
  const player = pool[0];
  const { unmount, offer } = openMarket(career, [player]);
  search(player.name);
  const cap = screen.getByRole('textbox', { name: /Maximum asking price/ });
  fireEvent.change(cap, { target: { value: '0' } });
  expect(screen.getByText('No players match your search.')).toBeVisible();
  expect(screen.getByText('0 results · 1 hidden by filters')).toBeVisible();
  const details = buildReportContext({}, 'footer-report-button');
  expect(details.gameScreen).toMatchObject({ phase: 'buy', matches: 0, hidden: 1 });
  expect(JSON.stringify(details)).not.toContain(player.name);
  expect(gameScreenSummary('club-manager', details)?.details).toContain('1 hidden by filters');
  expect(buildReportContext({}, 'game-report-button', false)).not.toHaveProperty('gameScreen');
  expect(buildReportContext({}, 'footer-report-button', true, 'soccer-career')).not.toHaveProperty('gameScreen');
  fireEvent.click(button('Clear filters'));
  expect(input()).toHaveValue(player.name);
  expect(input()).toHaveFocus();
  expect(cap).toHaveValue('');
  expect(screen.getByText(player.name)).toBeVisible();
  expect(offer).not.toHaveBeenCalled();
  unmount();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
});

it('carries an external squad search to Buy and never opens a closed transfer window', () => {
  const player = pool[0];
  const open = vi.fn();
  const squad = (c: CareerState) => <SquadScreen squad={c.squad} career={c} xiIds={c.xiIds} market={[player]} onSearchTransfers={open} />;
  const app = render(squad(career));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: player.name } });
  fireEvent.click(button('View in Transfers (1)'));
  expect(open).toHaveBeenCalledWith({ mode: 'buy', query: player.name });
  app.rerender(squad({ ...career, transferWindow: null }));
  expect(screen.getByText('The transfer window is closed.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'View in Transfers (1)' })).toBeNull();
  app.unmount();
  openMarket(career, [player], open.mock.calls[0][0]);
  expect(input()).toHaveValue(player.name);
  expect(input()).toHaveFocus();
  expect(screen.getByText(player.name)).toBeVisible();
});

it('distinguishes the current squad, players out on loan and free agents without changing ownership', () => {
  const [loan, owned] = career.squad;
  const c: CareerState = { ...career, squad: career.squad.slice(1),
    loanedOut: [{ player: loan, club: 'Toronto FC', fee: 0, season: 1 }],
    freeAgents: ['Test free agent', 'Different player'].map(name => ({
      name, rating: 67, age: 25, since: 1, position: 'CM', generated: true, reason: 'unattached',
    })) };
  const before = JSON.stringify(c);
  openMarket(c, []);
  search(owned.name);
  expect(screen.getByText(/Already in your squad/)).toBeVisible();
  search(loan.name);
  expect(screen.getByText(/Out on loan at Toronto FC/)).toBeVisible();
  search('Test free');
  fireEvent.click(button('View free agents (1)'));
  expect(screen.getByRole('searchbox', { name: 'Find a free agent' })).toHaveValue('Test free');
  expect(screen.getByText('1 of 2 free agents')).toBeVisible();
  expect(screen.queryByText('Different player')).toBeNull();
  expect(JSON.stringify(c)).toBe(before);
});

const squadQuery = (value: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Find a squad player' }), { target: { value } });

it('keeps the current Barcelona winger in the active squad and rival market without a historical copy', () => {
  const c = startCareer('Barcelona');
  const name = 'Lamine Yamal';
  const before = JSON.stringify(c);
  expect(c.squad.filter(p => p.name === name)).toHaveLength(1);
  const app = render(<SquadScreen squad={c.squad} career={c} xiIds={c.xiIds} market={marketForScreen(c)} />);
  squadQuery('yamal lamine');
  expect(screen.getByText('1 in squad · 0 out on loan')).toBeVisible();
  expect(screen.getByText(name)).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Player records' })).toBeNull();
  expect(JSON.stringify(c)).toBe(before);
  app.unmount();
  const listings = marketForScreen(career).filter(p => p.name === name);
  expect(listings.map(p => p.club)).toEqual(['Barcelona']);
  openMarket(career, listings);
  search('Barcelona Yamal');
  expect(screen.getByText(name)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Review historical arrivals' })).toBeNull();
});

it('follows a 2005 Barcelona squad to 2008 and keeps a former player separate from the two Ronaldos', () => {
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.6);
  try {
    let c = structuredClone(start2005);
    const name = 'Lionel Messi';
    expect(c.squad.find(p => p.name === name)).toMatchObject({ age: 17, contractYears: 1 });
    const ronaldo = clubPlayerSearch('Ronaldo');
    const opening = opening2005.filter(p => ronaldo.matches(p.name));
    expect(opening.map(p => p.name)).toEqual(expect.arrayContaining(['Ronaldo', 'Cristiano Ronaldo']));
    for (let season = 1; season <= 3; season++) {
      c = startNextSeason({ ...c, pendingSummary: { season, club: c.clubName, position: 3 } as NonNullable<CareerState['pendingSummary']> });
    }
    expect(c.season).toBe(4);
    expect(c.retiredNames).not.toContain(name);
    const result = playerRecords(c, clubPlayerSearch('messi'));
    expect(result.freeCount).toBe(1);
    expect(result.rows).toEqual([expect.objectContaining({ name, title: 'Free agent', detail: expect.stringContaining('Age 20 · Contract expired') })]);
  } finally { rng.mockRestore(); }
});

it('shows the actual 2010 expiry after rollover and forwards the exact name to free agency even with a closed window', () => {
  const original = structuredClone(start2010);
  const name = 'Lionel Messi';
  expect(original.squad.find(p => p.name === name)).toMatchObject({ age: 22, contractYears: 1 });
  const c = { ...startNextSeason({ ...original, pendingSummary: { season: 1, club: 'Barcelona', position: 3 } as NonNullable<CareerState['pendingSummary']> }), transferWindow: null };
  expect(c.freeAgents?.find(p => p.name === name)).toMatchObject({ reason: 'expired', age: 23 });
  const before = JSON.stringify(c);
  const open = vi.fn();
  const app = render(<SquadScreen squad={c.squad} career={c} xiIds={c.xiIds} market={marketForScreen(c)} onSearchTransfers={open} />);
  squadQuery(name);
  expect(screen.getByText(/Age 23 · Contract expired · Season 2/)).toBeVisible();
  expect(screen.queryByText(/Retired/)).toBeNull();
  fireEvent.click(button('View free agents (1)'));
  expect(open).toHaveBeenCalledWith({ query: name, mode: 'free' });
  app.unmount();
  openMarket(c, [], open.mock.calls[0][0]);
  expect(screen.getByRole('searchbox', { name: 'Find a free agent' })).toHaveValue(name);
  expect(screen.getByText(name)).toBeVisible();
  expect(screen.getByText(/Too good to sign|same-season return is unavailable/)).toBeVisible();
  expect(JSON.stringify(c)).toBe(before);
});

it('keeps retirement, previous names, league exits and identical names separate while paginating', () => {
  const former = { name: 'Ríos Test', age: 36, rating: 70 };
  const c: CareerState = { ...career,
    retiredNames: [former.name, 'Rios One', 'Rios Two', 'Rios Three'],
    retiredLastSummer: [former], freeAgentsRetired: [{ ...former, name: 'Rios Pool' }],
    freeAgentsLeft: [{ ...former, name: 'Rios Elsewhere' }],
    freeAgents: [{ name: former.name, age: 20, position: 'GK', rating: 55, since: 2, reason: 'released', fromMyClub: true, trimmed: true }],
  };
  openMarket(c, []);
  search('rios');
  expect(screen.getByText(/Released to meet the squad limit/)).toBeVisible();
  expect(screen.getAllByText('Retired last summer')).toHaveLength(2);
  fireEvent.click(button('Show all 7 records'));
  expect(screen.getAllByText(former.name)).toHaveLength(2);
  expect(screen.getAllByText('Retired')).toHaveLength(3);
  expect(screen.getByText('Left the simulated leagues')).toBeVisible();
  search('Rios Elsewhere');
  expect(screen.queryByText(/Retired/)).toBeNull();
  search('rios');
  expect(button('Show all 7 records')).toHaveAttribute('aria-expanded', 'false');
});

it('finds a future graduate, opens the real desk, and requires the usual registration and wages', () => {
  const start = structuredClone(start2020);
  const name = 'Lamine Yamal';
  const before = JSON.stringify(start);
  const ui = openMarket(start, opening2020);
  search('Yamal Barcelona');
  expect(screen.getByText(/Barcelona · 2022-23 · Historical arrivals are off/)).toBeVisible();
  fireEvent.click(button('Review historical arrivals'));
  expect(ui.arrivals).toHaveBeenCalledOnce();
  expect(JSON.stringify(start)).toBe(before);
  ui.unmount();
  const active = setHistoricalIntake(start, true)!;
  const lookup = clubPlayerSearch('Yamal');
  expect(playerRecords(active, lookup).rows[0].detail).toContain('Scheduled');
  const c = { ...active, season: 3 };
  const jump = vi.fn();
  const app = render(<SquadScreen squad={c.squad} career={c} xiIds={c.xiIds} onReviewArrivals={jump} />);
  squadQuery('Yamal');
  expect(screen.getByText(/Review his contract/)).toBeVisible();
  fireEvent.click(button('Review historical arrivals'));
  expect(jump).toHaveBeenCalledOnce();
  app.unmount();
  const served = { current: 0 };
  const commit = vi.fn();
  const desk = render(<HistoricalArrivals career={c} onCommit={commit} onSearch={vi.fn()} jump={1} served={served} />);
  expect(desk.container.querySelector('summary')).toHaveFocus();
  expect(desk.container.querySelector('details')).toHaveAttribute('open');
  expect(served.current).toBe(1);
  fireEvent.click(button('Review Lamine Yamal contract'));
  fireEvent.click(button('Cancel'));
  expect(commit).not.toHaveBeenCalled();
  expect(signHistoricalGraduate({ ...c, wageCap: 0 }, name)).toBeNull();
  const signed = signHistoricalGraduate(c, name)!;
  expect(wageBill(signed)).toBeGreaterThan(wageBill(c));
  expect(signed.squad.filter(p => p.name === name)).toHaveLength(1);
  expect(historicalArrivalSearch(signed, lookup.matches)).toHaveLength(0);
  expect(historicalArrivalSearch({ ...c, retiredNames: [name] }, lookup.matches)).toHaveLength(0);
  expect(historicalArrivalSearch(career, lookup.matches)).toHaveLength(0);
  expect(playerRecords({ ...start, season: 4 }, lookup).rows[0]).toMatchObject({ review: false, detail: expect.stringContaining('has passed') });
});
