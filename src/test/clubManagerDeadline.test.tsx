import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { keyedRng } from '@/lib/keyedRng';
import { acceptBid, loadCareer, playNextEntry, recallLoanedPlayer, startCareer, type CareerState } from '@/lib/clubManager';
import { closeWindow, lastClosedWindow } from '@/lib/clubManagerDeadline';

afterEach(cleanup);

function offers() {
  const state = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { deadlineHistory: 1 });
  const [a, b, c] = state.squad;
  state.incomingBids = [a, b, c].map((player, i) => ({
    playerId: player.id, playerName: player.name, club: 'Arsenal', offer: 3 + i, status: i === 0 ? 'improved' : 'open',
    ...(i === 1 && { loan: true }), ...(i === 2 && { clauseMet: true }),
  }));
  return state;
}

function shut(state: CareerState) {
  closeWindow(state);
  state.incomingBids = [];
  state.transferWindow = null;
  state.windowWeeksLeft = 0;
  return loadCareer(JSON.stringify(state))!;
}

it('keeps only expired bids, never a live deal or a release clause, after reload', () => {
  const state = offers();
  const before = structuredClone(state.incomingBids!);
  const loaded = shut(state);
  expect(loaded.budget).toBe(state.budget);
  const receipt = lastClosedWindow(loaded)!;
  expect(receipt.bids).toEqual([
    { playerId: before[0].playerId, playerName: before[0].playerName, club: 'Arsenal', offer: 3 },
    { playerId: before[1].playerId, playerName: before[1].playerName, club: 'Arsenal', offer: 4, loan: true },
  ]);
  for (const bid of receipt.bids) expect(acceptBid(loaded, bid.playerId)).toBeNull();
  const action = vi.fn();
  const props = { market: [], onNegotiate: action, onOffer: action, onWalk: action, onDismissNegotiation: action,
    onClause: action, onLoan: action, onAcceptBid: action, onRejectBid: action, onSetStatus: action,
    onLoanOut: action, onProposeTerms: action, onBuyLoanee: action, onEndLoanEarly: action, onRecallLoanee: action };
  const view = render(<TransferScreen career={loaded} {...props} />);
  fireEvent.click(view.getByRole('button', { name: 'Sell' }));
  const header = view.getByText('Summer deadline · 2 expired offers');
  fireEvent.click(header);
  const panel = header.closest('details')!;
  expect(panel).toHaveTextContent('Arsenal · Transfer');
  expect(panel).toHaveTextContent('Arsenal · Loan');
  expect(panel.querySelector('button')).toBeNull();
  expect(action).not.toHaveBeenCalled();
});

it('does not invent receipts for other employers, earlier careers, changed data or empty windows', () => {
  const legacy = offers();
  delete legacy.deadlineHistory;
  expect(shut(legacy).closedWindow).toBeUndefined();
  const state = shut(offers());
  const row = state.closedWindow!;
  expect(lastClosedWindow({ ...state, season: state.season + 1 })).toBeUndefined();
  expect(lastClosedWindow({ ...state, clubName: 'Liverpool' })).toBeUndefined();
  expect(lastClosedWindow({ ...state, transferWindow: 'summer' })).toBeUndefined();
  expect(lastClosedWindow({ ...state, closedWindow: { ...row, bids: [{ ...row.bids[0], offer: -1 }] } })).toBeUndefined();
  expect(lastClosedWindow({ ...state, closedWindow: { ...row, bids: Array(31).fill(row.bids[0]) } })).toBeUndefined();
  state.transferWindow = 'january';
  expect(lastClosedWindow(state)).toEqual(row);
  expect(shut(state).closedWindow).toBeUndefined();
});

function brentford(exact: boolean) {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('window-and-clause'));
  try {
    const state = startCareer('Brentford', 'now', undefined, undefined, undefined, undefined, {
      marketFit: true, deadlineHistory: 1, ...(exact && { exactSaleBalance: 1 as const }),
    });
    for (const player of state.squad) {
      delete player.releaseClause;
      delete player.wantsOut;
      player.transferStatus = 'blocked';
    }
    const [first, second] = state.squad.filter(p => !p.onLoan && !state.xiIds.includes(p.id) && p.position !== 'GK');
    return { state, first, second };
  } finally {
    random.mockRestore();
  }
}

it.each([true, false])('separates a paid clause from an expired counter and the home gate (exact %s)', exact => {
  const { state, first, second } = brentford(exact);
  first.releaseClause = 12;
  state.windowWeeksLeft = 1;
  state.incomingBids = [
    { playerId: first.id, playerName: first.name, club: 'Arsenal', offer: 12, status: 'open', clauseMet: true },
    { playerId: second.id, playerName: second.name, club: 'Liverpool', offer: 13.8, status: 'improved' },
  ];
  expect(state.budget).toBe(69);
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.61);
  try {
    const end = playNextEntry(state, { skipHalftime: true }).state;
    const loaded = loadCareer(JSON.stringify(end))!;
    expect(loaded.transferWindow).toBeNull();
    expect(loaded.incomingBids).toEqual([]);
    expect(loaded.squad.some(p => p.id === first.id)).toBe(false);
    expect(loaded.squad.some(p => p.id === second.id)).toBe(true);
    expect(loaded.transferLog?.filter(t => t.name === first.name)).toEqual([
      expect.objectContaining({ from: 'Brentford', to: 'Arsenal', fee: 12 }),
    ]);
    expect(lastClosedWindow(loaded)?.bids).toEqual([
      { playerId: second.id, playerName: second.name, club: 'Liverpool', offer: 13.8 },
    ]);
    expect(loaded.finance?.lastGate).toBe(1.8);
    expect(loaded.books?.season.shirts?.paidPence).toBe(2_000_000);
    expect(loaded.exactSaleBalance).toBe(exact ? 1 : undefined);
    expect(loaded.budget).toBe(exact ? 82.82 : 82.8);
    expect(end.budget).toBe(loaded.budget);
    expect(acceptBid(loaded, first.id)).toBeNull();
    expect(acceptBid(loaded, second.id)).toBeNull();
  } finally {
    random.mockRestore();
  }
});

it.each(['sale', 'loan', 'buyback'] as const)('preserves the starting balance to the penny after a %s', kind => {
  const { state, first } = brentford(true);
  state.budget = 69.07999999;
  first.sellOnOwed = { club: 'Former FC', pct: 20 };
  state.incomingBids = [{ playerId: first.id, playerName: first.name, club: 'Arsenal', status: 'improved',
    offer: kind === 'loan' ? 2.3 : 13.8, ...(kind === 'loan' && { loan: true }) }];
  const end = acceptBid(state, first.id, kind === 'buyback' ? 'buyback' : undefined)!;
  expect(end.budget).toBe(kind === 'loan' ? 71.37999999 : kind === 'sale' ? 80.07999999 : 77.87999999);
  const loaded = loadCareer(JSON.stringify(end))!;
  expect(loaded.budget).toBe(end.budget);
  expect(acceptBid(loaded, first.id)).toBeNull();
  if (kind === 'loan') {
    const fee = loaded.loanedOut!.find(row => row.player.id === first.id)!.recallFee!;
    expect(fee).toBeGreaterThan(0);
    const back = recallLoanedPlayer(loaded, first.id)!;
    expect(Math.round(back.budget * 100_000_000)).toBe(7_137_999_999 - Math.round(fee * 100_000_000));
    expect(recallLoanedPlayer(back, first.id)).toBeNull();
  }
});
