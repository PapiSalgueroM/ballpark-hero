import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { acceptBid, setTransferStatus, startCareer, type CareerState } from '@/lib/clubManager';

afterEach(cleanup);

it('shows when a listed player can receive a bid and why an existing offer cannot be accepted', () => {
  const career = startCareer('Brentford');
  const keeper = career.squad.find(p => p.position === 'GK' && !p.onLoan)!;
  const listed = setTransferStatus({ ...career, incomingBids: [] }, keeper.id, 'listed');
  const action = vi.fn();
  const props = { market: [], onNegotiate: action, onOffer: action, onWalk: action, onDismissNegotiation: action,
    onClause: action, onLoan: action, onAcceptBid: action, onRejectBid: action, onSetStatus: action,
    onLoanOut: action, onProposeTerms: action, onBuyLoanee: action, onEndLoanEarly: action, onRecallLoanee: action };
  const draw = (state: CareerState) => <TransferScreen career={state} {...props} />;
  const view = render(draw(listed));
  fireEvent.click(view.getByRole('button', { name: 'Sell' }));
  expect(view.getByText('No bid yet. Check again after your next match week.')).toBeVisible();
  view.rerender(draw({ ...listed, windowWeeksLeft: 1 }));
  expect(view.getByText('No bid yet. Clubs can bid again when the next window opens.')).toBeVisible();
  const bid = { playerId: keeper.id, playerName: keeper.name, club: 'Arsenal', offer: 12, status: 'open' as const };
  const offered = { ...listed, incomingBids: [bid] };
  const lastKeeper = { ...offered, squad: offered.squad.filter(p => p.position !== 'GK' || p.id === keeper.id) };
  view.rerender(draw(lastKeeper));
  expect(acceptBid(lastKeeper, keeper.id)).toBeNull();
  const blocked = view.getByRole('button', { name: 'Accept' });
  expect(blocked).toBeDisabled();
  expect(blocked).toHaveAccessibleDescription(`${keeper.name} is your only keeper.`);
  view.rerender(draw(offered));
  expect(view.getByRole('button', { name: 'Accept' })).toBeEnabled();
  const sold = acceptBid(offered, keeper.id)!;
  expect(sold.budget).toBe(Math.round((offered.budget + bid.offer) * 10) / 10);
  expect(sold.squad.some(p => p.id === keeper.id)).toBe(false);
  expect(acceptBid(sold, keeper.id)).toBeNull();
});
