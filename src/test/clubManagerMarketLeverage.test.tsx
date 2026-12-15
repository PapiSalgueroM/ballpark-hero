import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import {
  buildMarket, ensureEraRosters, loadCareer, makeOffer, marketForScreen, offerTerms, saveCareer, startCareer, startNegotiation,
  type CareerState, type MarketPlayer,
} from '@/lib/clubManager';
import { marketForMe } from '@/lib/clubManagerDifficulty';
import { setDifficulty } from '@/lib/clubManagerStart';

const noop = () => {};

function club(name: string): CareerState {
  let seed = 1;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ seed >>> 15, seed | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  });
  try { return { ...startCareer(name, 'now'), budget: 500, wageCap: 10_000 }; }
  finally { random.mockRestore(); }
}

function target(career: CareerState, name: string): MarketPlayer {
  const player = marketForScreen(career).find(row => row.name === name);
  expect(player, `Missing market target ${name}`).toBeDefined();
  return player!;
}

function begin(career: CareerState, player: MarketPlayer) {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  try { return startNegotiation(career, player)!; }
  finally { random.mockRestore(); }
}

function Market({ initial, player }: { initial: CareerState; player: MarketPlayer }) {
  const [career, setCareer] = useState(initial);
  return <TransferScreen career={career} market={[player]} onNegotiate={candidate => {
    setCareer(state => begin(state, candidate));
  }} onOffer={(amount, extras) => setCareer(state => makeOffer(state, amount, extras) ?? state)}
    onWalk={noop} onDismissNegotiation={noop} onClause={noop} onLoan={noop} onAcceptBid={noop} onRejectBid={noop}
    onSetStatus={noop} onLoanOut={noop} onProposeTerms={noop} onBuyLoanee={noop} onEndLoanEarly={noop} onRecallLoanee={noop} />;
}

beforeAll(() => ensureEraRosters('now'));
beforeEach(() => localStorage.clear());

describe('Club Manager transfer leverage', () => {
  it('shows a higher asking price independently of the scout valuation for protected City starters', () => {
    const career = club('Everton');
    const enzo = target(career, 'Enzo Fernández');
    const anderson = target(career, 'Elliot Anderson');
    expect(enzo.club).toBe('Manchester City');
    expect(anderson.club).toBe('Manchester City');
    expect(enzo.price).toBeGreaterThanOrEqual(105);
    expect(anderson.price).toBeGreaterThanOrEqual(85);
    expect(enzo.value).toBeLessThan(enzo.price);

    render(<Market initial={career} player={enzo} />);
    expect(screen.getByText(/worth £/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Talk.*£/ }));
    expect(screen.getByText(/protecting a key player/)).toBeVisible();
    expect(screen.getByText(/needs convincing/)).toBeVisible();
    expect(screen.getByText(/Their ask:/)).toBeVisible();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Your bid in millions' }), { target: { value: '107' } });
    expect(screen.queryByText('They will take this')).toBeNull();
  });

  it('keeps the protected package floor and the distinct wage demand after a save reload', () => {
    const smaller = club('Everton');
    const peer = club('Arsenal');
    const p = target(smaller, 'Enzo Fernández');
    const held = begin(smaller, p);
    expect(saveCareer(held)).toBe(true);
    const restored = loadCareer()!;
    expect(restored.negotiation).toEqual(held.negotiation);
    const belowPrice = p.price - 0.1;
    let counter = restored;
    for (let i = 0; i < 6; i++) counter = makeOffer(counter, belowPrice) ?? counter;
    expect(counter.negotiation?.phase).toBe('fee');

    const smallerTerms = makeOffer(restored, restored.negotiation!.theirAsk)!;
    const peerDesk = begin(peer, target(peer, 'Enzo Fernández'));
    const peerTerms = makeOffer(peerDesk, peerDesk.negotiation!.theirAsk)!;
    expect(smallerTerms.negotiation?.phase).toBe('terms');
    expect(peerTerms.negotiation?.phase).toBe('terms');
    expect(smallerTerms.negotiation!.terms!.want.wage).toBeGreaterThan(peerTerms.negotiation!.terms!.want.wage);

    const agreed = smallerTerms.negotiation!;
    const signed = offerTerms(smallerTerms, agreed.terms!.want)!;
    expect(signed.negotiation?.status).toBe('agreed');
    expect(signed.seasonSignings.at(-1)).toMatchObject({ name: p.name, fee: agreed.agreedFee, bonus: agreed.terms!.want.bonus });
  });

  it('keeps legacy pending talks and ordinary listings on their original terms', () => {
    const career = club('Everton');
    const base = buildMarket(career);
    const ordinary = base.find(row => !row.generated && row.rating < 80 && row.club === 'Manchester City')!;
    const oldEnzo = base.find(row => row.name === 'Enzo Fernández')!;
    expect(target(career, ordinary.name).price).toBe(ordinary.price);

    const held = begin(career, oldEnzo);
    expect(saveCareer(held)).toBe(true);
    const restored = loadCareer()!;
    expect(restored.negotiation).toEqual(held.negotiation);
    expect(restored.negotiation!.theirAsk).toBeLessThan(target(career, oldEnzo.name).price);
    expect(makeOffer(restored, restored.negotiation!.theirAsk)?.negotiation?.phase).toBe('terms');
  });

  it('matches a protected fee to the price shown on a different difficulty', () => {
    const career = club('Everton');
    const easy = setDifficulty(career, 'easy')!;
    const normalPrice = target(career, 'Enzo Fernández').price;
    const [discounted] = marketForMe(easy, [target(easy, 'Enzo Fernández')]);
    expect(discounted.price).toBeLessThan(normalPrice);
    expect(discounted.marketLeverage?.protectedFee).toBe(discounted.price);
  });
});
