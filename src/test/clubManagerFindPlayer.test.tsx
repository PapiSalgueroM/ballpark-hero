import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, afterEach, expect, it, vi } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { marketForScreen, startCareer, type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { clubPlayerSearch, type ClubSearchTarget } from '@/lib/clubPlayerSearch';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';

let career: CareerState;
let pool: MarketPlayer[];
const path = location.href;
beforeAll(() => {
  career = startCareer('Brentford');
  pool = marketForScreen(career).filter(p => !p.generated).sort((a, b) => b.rating - a.rating).slice(0, 101);
  expect(pool).toHaveLength(101);
}, 60000);
afterEach(() => { cleanup(); window.history.replaceState({}, '', path); });

function openMarket(c: CareerState, market: MarketPlayer[], initialSearch?: ClubSearchTarget) {
  const noAction = () => { throw new Error('Search took a binding action'); };
  const offer = vi.fn();
  const app = render(<TransferScreen career={c} market={market} initialSearch={initialSearch}
    onOffer={noAction} onNegotiate={offer} onWalk={noAction} onDismissNegotiation={noAction}
    onClause={noAction} onLoan={noAction} onAcceptBid={noAction} onRejectBid={noAction}
    onSetStatus={noAction} onLoanOut={noAction} onProposeTerms={noAction} onBuyLoanee={noAction}
    onEndLoanEarly={noAction} onRecallLoanee={noAction} onSignFreeAgent={noAction} />);
  return { ...app, offer };
}
const input = () => screen.getByRole('textbox', { name: 'Search player or club' });
const button = (label: string) => screen.getByRole('button', { name: label });
const search = (value: string) => fireEvent.change(input(), { target: { value } });

it('matches accents, reordered words, apostrophes and player plus club without guessing another player', () => {
  expect(clubPlayerSearch('junior vini').matches('Vinícius Júnior')).toBe(true);
  expect(clubPlayerSearch('O’Neill').matches("O'Neill")).toBe(true);
  expect(clubPlayerSearch('Madrid Mbappe').matches('Kylian Mbappé', 'Real Madrid')).toBe(true);
  expect(clubPlayerSearch('Madrid Mbappe').matches('Kylian Mbappé', 'Paris')).toBe(false);
});

it('reaches the last legal listing beyond 50 and starts a fresh query on the first page', () => {
  const original = JSON.stringify(career);
  const { offer } = openMarket(career, pool);
  expect(button('Previous players')).toBeDisabled();
  expect(screen.queryByText(pool[100].name)).toBeNull();
  fireEvent.click(button('Next players'));
  expect(screen.getByText('51–100 of 101')).toBeVisible();
  fireEvent.click(button('Next players'));
  expect(button('Next players')).toBeDisabled();
  expect(screen.getByText('101 of 101')).toBeVisible();
  expect(screen.getByText(pool[100].name)).toBeVisible();
  fireEvent.click(button('Previous players'));
  search(pool[0].name);
  expect(screen.getByText(pool[0].name)).toBeVisible();
  fireEvent.click(button('Clear search'));
  expect(screen.getByText('1–50 of 101')).toBeVisible();
  expect(offer).not.toHaveBeenCalled();
  expect(JSON.stringify(career)).toBe(original);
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
