import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SAVE_KEY, acceptBid, approachSaleBuyer, buyerPool, buybackSaleTerms, compareSaleTerms, findSaleBuyers, generateIncomingBids, loadCareer, moneyIn,
  playNextEntry, rejectBid, saveCareer, sellValue, setTransferStatus, startCareer, worldSeedOf, type CareerState,
} from '@/lib/clubManager';
import { askingFee, buyerInterest, buyerWillBid, readSaleApproach, type AskingPrice } from '@/lib/clubManagerBuyerFinder';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { simToWeek } from '@/lib/clubManagerCalendar';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import type { SaleCommit } from '@/components/club-manager/SaleBuyerFinder';

afterEach(() => {
  cleanup();
  localStorage.removeItem(SAVE_KEY);
  vi.restoreAllMocks();
});

function fixture(era = 'now') {
  const state = startCareer(era === 'now' ? 'Brentford' : 'Newcastle', era);
  state.incomingBids = [];
  state.transferLog = [];
  const target = state.squad.find(p => p.position !== 'GK' && !p.onLoan)!;
  state.squad = state.squad.map(p => ({ ...p, releaseClause: undefined, wantsOut: false,
    ...(p.id === target.id ? { contractYears: 3, value: 20, age: 25, rating: 78, sellOnOwed: { club: 'Former FC', pct: 20 } }
      : { transferStatus: 'blocked' as const }) }));
  return { career: setTransferStatus(state, target.id, 'listed'), id: target.id };
}

function contact(wantBid = true, price: AskingPrice = 'quick') {
  const { career, id } = fixture();
  const report = findSaleBuyers(career, id, price)!;
  for (const buyer of report.buyers) {
    const next = approachSaleBuyer(career, id, buyer.club, price, report.fee)!;
    if (buyerWillBid(next.saleApproach!, buyer.chance, worldSeedOf(next)) === wantBid) {
      return { next, id, buyer, report };
    }
  }
  throw new Error('No suitable buyer in test fixture');
}

function reply(next: CareerState, random = 0.65) {
  const draw = vi.spyOn(Math, 'random').mockReturnValue(random);
  try {
    const state = { ...next, windowWeeksLeft: next.windowWeeksLeft! - 1 };
    generateIncomingBids(state, true);
    return state;
  } finally { draw.mockRestore(); }
}

describe('Choosing a buyer for a transfer-listed player', () => {
  it('uses age and the actual competition for places, with a floor and ceiling on interest', () => {
    const { career, id } = fixture();
    const p = { ...career.squad.find(p => p.id === id)!, position: 'CB' as const };
    expect(buyerInterest(p, [87, 68, 74], 'value')).toEqual({ depth: 3, benchmark: 74, role: 'Likely starter', chance: 58 });
    expect(buyerInterest({ ...p, age: 33, position: 'GK' }, [87, 68, 74], 'premium')).toMatchObject({ benchmark: 87, role: 'Cover', chance: 5 });
    expect(buyerInterest({ ...p, age: 22 }, [59], 'quick').chance).toBe(90);
    expect(buyerInterest(p, [NaN], 'value')).toMatchObject({ benchmark: null, role: 'Depth unknown', chance: 46 });
    expect(askingFee(0.3, 'quick')).toBe(0.3);
    expect(askingFee(1, 'premium')).toBe(1.2);
  });

  it('shows net proceeds and affordable buyers without changing the save or advancing the simulation', () => {
    const { career, id } = fixture();
    const original = JSON.stringify(career);
    const random = vi.spyOn(Math, 'random');
    const low = findSaleBuyers(career, id, 'quick')!;
    const high = findSaleBuyers(career, id, 'premium')!;
    const worth = sellValue(career.squad.find(p => p.id === id)!);
    expect(low.fee).toBe(askingFee(worth, 'quick'));
    expect(low.cut).toBe(Math.round(low.fee * 2) / 10);
    expect(low.netFee + low.cut).toBeCloseTo(low.fee);
    expect(low.buyers.length).toBeGreaterThan(3);
    expect(low.buyers.length).toBeGreaterThanOrEqual(high.buyers.length);
    expect(low.buyers.length + low.overBudget + low.noSlot).toBe(buyerPool(career).length);
    const byClub = new Map(low.buyers.map(b => [b.club, b]));
    expect(byClub.size).toBe(low.buyers.length);
    expect(byClub.has(career.clubName)).toBe(false);
    for (const b of high.buyers) expect(byClub.get(b.club)!.chance).toBeGreaterThan(b.chance);
    expect(random).not.toHaveBeenCalled();
    expect(JSON.stringify(career)).toBe(original);
  });

  it('respects the historic market and January schedule, excludes the seller and counts reservations', async () => {
    await ensureEraRosters('era2010');
    const { career, id } = fixture('era2010');
    career.transferWindow = 'january';
    const pool = buyerPool(career);
    const quote = findSaleBuyers(career, id, 'value')!;
    const [first, second, third] = quote.buyers.map(b => pool.find(c => c.name === b.club)!);
    expect(quote.buyers.every(b => pool.some(c => c.name === b.club && c.budget >= quote.fee))).toBe(true);
    career.incomingBids = [{ playerId: 'else', playerName: 'Other', club: first.name, rival: second.name,
      offer: Math.max(first.budget, second.budget), status: 'open' }];
    career.transferLog = [{ name: 'Deal', from: 'Other', to: third.name, fee: third.budget, season: career.season, week: 0 }];
    const next = findSaleBuyers(career, id, 'value')!;
    for (const club of [first, second, third]) {
      expect(next.buyers.some(b => b.club === club.name)).toBe(false);
      expect(approachSaleBuyer(career, id, club.name, 'value', quote.fee)).toBeNull();
    }
    expect(approachSaleBuyer(career, id, next.buyers[0].club, 'value', quote.fee)?.saleApproach?.window).toBe('january');
  });

  it('blocks expired quotes, clause prices, unavailable players, existing offers and deadline day', () => {
    const { career, id } = fixture();
    const quote = findSaleBuyers(career, id, 'value')!;
    const buyer = quote.buyers[0].club;
    const send = (state: CareerState) => approachSaleBuyer(state, id, buyer, 'value', quote.fee);
    expect(approachSaleBuyer(career, id, buyer, 'value', quote.fee + 1)).toBeNull();
    expect(approachSaleBuyer(career, id, career.clubName, 'value', quote.fee)).toBeNull();
    expect(send(setTransferStatus(career, id, null))).toBeNull();
    expect(send({ ...career, windowWeeksLeft: 1 })).toBeNull();
    expect(send({ ...career, transferWindow: null })).toBeNull();
    expect(send({ ...career, incomingBids: [{ playerId: id, playerName: 'Offer', club: buyer, offer: 1, status: 'open' }] })).toBeNull();
    const player = career.squad.find(p => p.id === id)!;
    expect(send({ ...career, squad: [player, ...career.squad.filter(p => p.id !== id).slice(0, 13)] })).toBeNull();
    player.position = 'GK';
    expect(send({ ...career, squad: career.squad.filter(p => p.position !== 'GK' || p.id === id) })).toBeNull();
    player.releaseClause = quote.fee;
    expect(send(career)).toBeNull();
    expect(findSaleBuyers(career, id, 'value')?.refusal).toMatch(/clause/);
    expect(findSaleBuyers(career, id, 'quick')?.refusal).toBeNull();
  });

  it('waits exactly one market week, reloads the same bid and keeps the full player until acceptance', () => {
    const { next, id, buyer, report } = contact();
    expect(next.incomingBids).toEqual([]);
    expect(readSaleApproach(next)?.result).toBe('pending');
    expect(saveCareer(next)).toBe(true);
    const reloaded = loadCareer()!;
    expect(reloaded.saleApproach).toEqual(next.saleApproach);
    const answered = reply(reloaded);
    expect(readSaleApproach(answered)?.result).toBe('bid');
    expect(answered.incomingBids).toEqual(reply(next).incomingBids);
    expect(answered.incomingBids).toMatchObject([{ playerId: id, club: buyer.club, offer: report.fee, status: 'open' }]);
    expect(answered.budget).toBe(next.budget);
    expect(answered.squad.some(p => p.id === id)).toBe(true);
    expect(findSaleBuyers(answered, id, 'quick')!.refusal).toMatch(/existing offer/);
    const sold = acceptBid(answered, id)!;
    expect(sold.squad.some(p => p.id === id)).toBe(false);
    expect(sold.budget).toBeCloseTo(next.budget + report.netFee);
    expect(sold.transferLog).toContainEqual(expect.objectContaining({ fee: report.fee, to: buyer.club }));
    expect(sold.seasonSignings.at(-1)?.fee).toBe(report.netFee);
    expect(acceptBid(sold, id)).toBeNull();
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const refused = rejectBid(answered, id);
    roll.mockRestore();
    expect(refused.squad.some(p => p.id === id)).toBe(true);
    expect(refused.budget).toBe(next.budget);
    expect(refused.incomingBids).toEqual([]);
  });

  it('quotes a real buyback and the sell-on share without reserving the player or cash', () => {
    const { next, id, buyer, report } = contact();
    const listed = { ...next, saleApproach: undefined };
    const original = JSON.stringify(listed);
    const rows = compareSaleTerms(listed, id, buyer.club);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ fee: report.fee, netFee: report.netFee, chance: buyer.chance, price: 'quick' });
    expect(JSON.stringify(listed)).toBe(original);
    const offered = reply(next);
    expect(rows[0].option).toBeTruthy();
    expect(rows[0].option).toEqual(buybackSaleTerms(offered, id));
    const sold = acceptBid(offered, id, 'buyback')!;
    expect(sold.budget).toBeCloseTo(listed.budget + rows[0].option!.netSaleFee);
    expect(sold.buybackOptions?.at(-1)).toMatchObject(rows[0].option!);
    expect(compareSaleTerms(offered, id, buyer.club)).toEqual([]);
  });

  it('shows the same chance at the minimum fee and does not offer buybacks on a blocked fee', () => {
    const { career, id } = fixture();
    const player = career.squad.find(p => p.id === id)!;
    const club = findSaleBuyers(career, id, 'value')!.buyers[0].club;
    player.releaseClause = sellValue(player);
    const quotes = compareSaleTerms(career, id, club);
    expect(quotes[1]).toMatchObject({ option: null, chance: null, refusal: 'Reaches a contract clause' });
    delete player.releaseClause;
    player.value = 0.2;
    const cheap = compareSaleTerms(career, id, club);
    expect(cheap.map(r => r.fee)).toEqual([0.3, 0.3, 0.3]);
    expect(new Set(cheap.map(r => r.chance)).size).toBe(1);
  });

  it('can decline, locks just one contact this week and lets the manager try again next week', () => {
    const { next, id, buyer, report } = contact(false, 'premium');
    expect(approachSaleBuyer(next, id, buyer.club, 'premium', report.fee)).toBeNull();
    const declined = reply(next);
    expect(declined.saleApproach?.result).toBe('declined');
    expect(declined.incomingBids).toEqual([]);
    expect(approachSaleBuyer(declined, id, buyer.club, 'premium', report.fee)?.saleApproach?.result).toBe('pending');
    expect(reply(declined).saleApproach).toBeUndefined();
  });

  it('cancels when unlisted and never rerolls that week or overwrites an independent offer', () => {
    const { next, id, buyer, report } = contact();
    const again = setTransferStatus(setTransferStatus(next, id, null), id, 'listed');
    expect(again.saleApproach?.result).toBe('cancelled');
    expect(approachSaleBuyer(again, id, buyer.club, 'quick', report.fee)).toBeNull();
    expect(reply(again).incomingBids).toEqual([]);
    const competing = reply(next, 0.2);
    expect(competing.saleApproach?.result).toBe('other');
    expect(competing.incomingBids).toHaveLength(1);
    expect(competing.incomingBids).toEqual(reply({ ...next, saleApproach: undefined }, 0.2).incomingBids);
  });

  it('rechecks the actual budget at reply time and ignores damaged, stale or foreign contacts', () => {
    const { next, buyer } = contact();
    const row = next.saleApproach!;
    next.transferLog = [{ season: next.season, name: 'Another', from: 'Other', to: buyer.club, fee: 999, week: 1 }];
    expect(reply(next).saleApproach?.result).toBe('unavailable');
    for (const damaged of [{ fee: row.fee + 0.1 }, { worth: NaN }, { season: next.season + 1 }, { seller: 'Other' },
      { playerName: '' }, { left: row.left + 2 }, { buyer: row.seller }]) {
      expect(reply({ ...next, saleApproach: { ...row, ...damaged } }).saleApproach).toBeUndefined();
    }
  });

  it('pauses fast-forward for a new buyer reply and lets the next run carry on', () => {
    const { next } = contact();
    vi.spyOn(Math, 'random').mockReturnValue(0.61);
    const stop = simToWeek(next, next.calendar.length);
    expect(stop.halt).toBe('sale-reply');
    expect(stop.lastReport).not.toBeNull();
    expect(stop.state.windowWeeksLeft).toBe(next.windowWeeksLeft! - 1);
    const resume = simToWeek(stop.state, stop.state.week + 1);
    expect(resume.halt).not.toBe('sale-reply');
    expect(resume.state.week).toBeGreaterThan(stop.state.week);
  });

  it('uses the real weekly match transition, with no extra simulation draws or changes to unrelated bids', () => {
    const { next } = contact();
    const play = (career: CareerState) => {
      const rng = vi.spyOn(Math, 'random').mockReturnValue(0.61);
      try {
        const state = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
        return { state, draws: rng.mock.calls.length };
      } finally { rng.mockRestore(); }
    };
    const base = play(structuredClone({ ...next, saleApproach: undefined }));
    const after = play(structuredClone(next));
    expect(after.state.saleApproach?.result).toBe('bid');
    expect(after.draws).toBe(base.draws);
    expect(after.state.table).toEqual(base.state.table);
    expect(after.state.squad).toEqual(base.state.squad);
    expect(after.state.incomingBids!.slice(0, -1)).toEqual(base.state.incomingBids);
  });
});

it('withdraws a listed player after an injury and cancels only the pending request on reload', () => {
  const { next, id, buyer } = contact();
  const player = next.squad.find(p => p.id === id)!;
  player.injuryWeeks = 3;
  player.matchInjury = { injuredOn: '2026-08-02', days: 20, returnDate: '2026-08-23' };
  const action = vi.fn();
  const onStatus = vi.fn();
  const draw = (career: CareerState) => <TransferScreen career={career} market={[]}
    onNegotiate={action} onOffer={action} onWalk={action} onDismissNegotiation={action} onClause={action} onLoan={action}
    onAcceptBid={action} onRejectBid={action} onSetStatus={onStatus} onLoanOut={action} onProposeTerms={action}
    onBuyLoanee={action} onEndLoanEarly={action} onRecallLoanee={action} />;
  const view = render(draw(next));
  fireEvent.click(view.getByRole('button', { name: 'Sell' }));
  const row = () => within(view.getByRole('group', { name: 'Transfer options for ' + player.name }));
  expect(row().getByText(/expected back 23 Aug 2026/)).toBeVisible();
  expect(row().getByText('Unlisting cancels your request to ' + buyer.club + '.')).toBeVisible();
  fireEvent.click(row().getByRole('button', { name: 'Unlist' }));
  expect(onStatus.mock.calls).toEqual([[id, null]]);
  const withdrawn = setTransferStatus(next, id, null);
  expect(saveCareer(withdrawn)).toBe(true);
  const saved = loadCareer()!;
  expect(saved.saleApproach?.result).toBe('cancelled');
  expect(saved.budget).toBe(next.budget);
  expect(saved.squad.find(p => p.id === id)).toMatchObject({
    injuryWeeks: 3, matchInjury: player.matchInjury, morale: player.morale, contractYears: player.contractYears,
  });
  expect(saved.squad.find(p => p.id === id)?.transferStatus).toBeUndefined();
  expect(reply(saved).incomingBids).toEqual([]);
  view.rerender(draw(saved));
  expect(row().queryByText(/Unlisting cancels/)).toBeNull();
  expect(row().getByRole('button', { name: 'Transfer list' })).toBeEnabled();
  expect(row().getByText(/expected back 23 Aug 2026/)).toBeVisible();
});

it('selects a player from Sell, compares prices, pages through clubs and recovers after a failed write', () => {
  const { career, id } = fixture();
  const player = career.squad.find(p => p.id === id)!;
  const other = career.squad.find(p => !p.onLoan && p.id !== id)!;
  const state = setTransferStatus(career, other.id, 'listed');
  const report = findSaleBuyers(state, id, 'quick')!;
  const action = vi.fn();
  const draw = (current: CareerState, commit: SaleCommit) => <TransferScreen career={current} market={[]} onCommitSale={commit}
    onNegotiate={action} onOffer={action} onWalk={action} onDismissNegotiation={action} onClause={action} onLoan={action}
    onAcceptBid={action} onRejectBid={action} onSetStatus={action} onLoanOut={action} onProposeTerms={action}
    onBuyLoanee={action} onEndLoanEarly={action} onRecallLoanee={action} />;
  const view = render(draw(state, make => !!make({ ...state })));
  fireEvent.click(view.getByRole('button', { name: 'Sell' }));
  fireEvent.click(view.getByRole('button', { name: 'Find buyers for ' + player.name }));
  const panel = within(view.getByRole('region', { name: 'Buyer finder' }));
  expect(panel.getByRole('combobox')).toHaveValue(id);
  fireEvent.click(panel.getByRole('button', { name: /Quick sale/ }));
  expect(panel.getByText('Keep ' + moneyIn(state)(report.netFee))).toBeVisible();
  expect(panel.getByText(/to Former FC/)).toBeVisible();
  const compare = panel.getAllByRole('button', { name: /Compare prices at/ })[0];
  fireEvent.click(compare);
  expect(panel.getByText('Quick sale · Selected')).toBeVisible();
  expect(compare).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(compare);
  fireEvent.click(panel.getByRole('button', { name: 'Next' }));
  const approach = () => panel.getAllByRole('button', { name: /^Approach / })[0];
  expect(approach().getAttribute('aria-label')).toContain(report.buyers[3].club);
  fireEvent.click(approach());
  expect(panel.getByRole('alert')).toBeVisible();
  expect(state.saleApproach).toBeUndefined();
  let saved = state;
  view.rerender(draw(state, make => { saved = make(state)!; return true; }));
  fireEvent.click(approach());
  view.rerender(draw(saved, action));
  expect(panel.getByRole('status')).toHaveTextContent(/Reply due/);
  expect(view.getByText(/Waiting for .* to reply/)).toBeVisible();
  expect(panel.queryByRole('combobox')).toBeNull();
  expect(view.queryByRole('button', { name: /Find buyers/ })).toBeNull();
  expect(saved.saleApproach?.buyer).toBe(report.buyers[3].club);
});
