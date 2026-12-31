import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { AppearanceFeeLedger } from '@/components/club-manager/AppearanceFeeCard';
import { settleAppearanceFees } from '@/lib/clubManagerAppearanceFees';
import { longDealBonusFloor, signingReleasePrice, signingWageTarget } from '@/lib/clubManagerDeals';
import {
  breakLoan, buyPlayer, exerciseLoanOption, loadCareer, loanIn,
  buildMarket, buyoutPackage, doorRefusal, payClause, releaseClauseOf, canLeaveSquad, contractLengthOptions, makeOffer, moneyIn, offerTerms, sellValue, startCareer, startNegotiation,
  type CareerState, type DealExtras, type MarketPlayer, type Negotiation,
} from '@/lib/clubManager';

/* Round 927: the deal moment. A negotiation leaving 'open' lands (or stings)
   ONCE, at the flip, and never on a screen opened onto a deal that had already
   closed. Every state below is written by the real engine on a real career, or
   is the engine's own open state with the status the engine would write. No
   player, club or figure is made up here. */

type TransferScreenProps = ComponentProps<typeof TransferScreen>;

const noop = () => {};
function Screen({ career, market, onOffer = noop, onProposeTerms = noop }: {
  career: CareerState;
  market: MarketPlayer[];
  onOffer?: (amount: number, extras?: DealExtras) => void;
  onProposeTerms?: TransferScreenProps['onProposeTerms'];
}) {
  return (
    <TransferScreen
      career={career} market={market}
      onNegotiate={noop} onOffer={onOffer} onWalk={noop} onDismissNegotiation={noop}
      onClause={noop} onLoan={noop} onAcceptBid={noop} onRejectBid={noop}
      onSetStatus={noop} onLoanOut={noop} onProposeTerms={onProposeTerms} onBuyLoanee={noop}
      onEndLoanEarly={noop} onRecallLoanee={noop}
    />
  );
}

/** The engine draws from Math.random, so the test gives it a fixed stream. */
function seedRandom(seed: number) {
  let s = seed >>> 0;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  });
}

interface Deal { market: MarketPlayer[]; open: CareerState; fee: CareerState; agreed: CareerState }

/** Open talks with an affordable man, shake on the fee, give him his terms. */
function playDeal(structured = false, eligible = (player: MarketPlayer) => true): Deal {
  const base = startCareer('Brentford');
  expect(base.transferWindow).not.toBeNull();
  const market = buildMarket(base);
  /* For the structured deal: add-ons, a sell-on, and one of mine in part
     exchange, an outfield senior the squad can spare. */
  const spare = [...base.squad]
    .filter(p => p.position !== 'GK' && !p.onLoan && !p.isYouth)
    .sort((a, b) => a.rating - b.rating)[0];
  const extras = structured ? { addOn: 2, sellOnPct: 10, swapId: spare.id } : undefined;
  for (const mp of market.filter(eligible).sort((a, b) => a.price - b.price)) {
    const open = startNegotiation(base, mp);
    if (!open?.negotiation) continue;
    if (open.negotiation.theirAsk > base.budget * 0.5) break;
    const fee = makeOffer(open, open.negotiation.theirAsk, extras);
    const want = fee?.negotiation?.terms?.want;
    if (!fee || !want) continue;
    const agreed = offerTerms(fee, want);
    if (agreed?.negotiation?.status !== 'agreed') continue;
    return { market, open, fee, agreed };
  }
  throw new Error('the engine agreed no deal on this seed: pick another seed');
}

// Re-read the open negotiation after each render. Testing Library can then
// check the full accessible name without visiting every player on the market.
const currentDeal = () => within(screen.getByTestId('cm-deal-card'));
const card = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-testid="cm-deal-card"]');
const statusWords = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-testid="cm-deal-status"]');
const count = (c: HTMLElement, cls: string) => c.querySelectorAll(`.${cls}`).length;
const closed = (open: CareerState, status: Negotiation['status'], note: string): CareerState => ({
  ...open,
  negotiation: { ...open.negotiation!, status, note },
});

beforeEach(() => seedRandom(927));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Club Manager: the deal moment', () => {
  it('counters only the real wage gap when a release clause is on the table', () => {
    const { fee } = playDeal(false, player => player.age >= 18);
    const negotiation = fee.negotiation!;
    const want = { wage: 100, bonus: 1, years: 4, role: 'key' as const };
    const open = { ...fee, budget: 200, negotiation: { ...negotiation, terms: { ...negotiation.terms!, want } } };
    const incomplete = { ...want, bonus: 0.5 };
    const matching = offerTerms(open, { ...incomplete, wage: 88, grantReleaseClause: true })!;
    expect(matching.negotiation).toMatchObject({ status: 'open', terms: { want: { wage: 100 }, offer: { wage: 88, grantReleaseClause: true } } });
    const withGap = offerTerms(open, { ...incomplete, wage: 80, grantReleaseClause: true })!;
    expect(withGap.negotiation).toMatchObject({ status: 'open', terms: { want: { wage: 97 } } });
    const standard = offerTerms(open, { ...incomplete, wage: 80 })!;
    expect(standard.negotiation).toMatchObject({ status: 'open', terms: { want: { wage: 93 } } });
  });

  it('quotes a release clause on a long deal, pays the quoted wage and keeps the exit price after reload', () => {
    const { market, fee } = playDeal(false, player => player.age >= 18 && player.age <= 23);
    const { player, terms } = fee.negotiation!;
    const want = terms!.want;
    let signed: CareerState | null = null;
    render(<Screen career={fee} market={market} onProposeTerms={terms => { signed = offerTerms(fee, terms); }} />);
    const checkbox = screen.getByRole('checkbox', { name: /Grant a .* release clause/ });
    fireEvent.click(checkbox);
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
    fireEvent.click(currentDeal().getByRole('button', { name: '8y' }));
    fireEvent.click(checkbox);
    fireEvent.click(currentDeal().getByRole('button', { name: 'Put it to him' }));
    const loaded = JSON.parse(JSON.stringify(signed)) as CareerState;
    expect(loaded.negotiation?.note).toContain('release clause');
    expect(loaded.squad.find(row => row.name === player.name)).toMatchObject({
      releaseClause: signingReleasePrice(player), contractYears: 8, wage: signingWageTarget(want, true),
    });
    expect(loaded.budget).toBeCloseTo(fee.budget - fee.negotiation!.agreedFee! - longDealBonusFloor(want, 8));
    expect(offerTerms(fee, want)?.squad.find(row => row.name === player.name)?.releaseClause).toBeUndefined();
  }, 15000);

  it('shows a below-value buyout separately from its bonus and requires funds for both', () => {
    const career = startCareer('Brentford');
    const market = buildMarket(career);
    const target = market.find(mp => (buyoutPackage(mp, career.season)?.bonus ?? 0) > 0)!;
    expect(target).toBeDefined();
    const quote = buyoutPackage(target, career.season)!;
    expect(quote.fee).toBeLessThan(target.value ?? target.price);
    expect(quote.total).toBeGreaterThanOrEqual(target.price);
    expect(quote.total).toBeCloseTo(quote.fee + quote.bonus);
    expect(releaseClauseOf(target, career.season)).toBe(quote.total);
    const short = { ...career, budget: quote.total - 0.1 };
    expect(doorRefusal(short, target, 'clause')).not.toBeNull();
    expect(payClause(short, target)).toBeNull();
    const funded = { ...career, budget: quote.total };
    const signed = payClause(funded, target)!;
    expect(signed.budget).toBe(0);
    expect(signed.seasonSignings).toContainEqual(expect.objectContaining({ name: target.name, fee: quote.fee, bonus: quote.bonus }));
    expect(funded.budget).toBe(quote.total);
    expect(payClause(signed, target)).toBeNull();
    const { container } = render(<Screen career={funded} market={[target]} />);
    expect(container.textContent).toContain('clause +');
    expect(container.textContent).toContain('signing bonus');
  }, 15000);

  it('signs an eligible player to eight years only when the agent premium and total budget are met', () => {
    const { market, fee } = playDeal(false, player => player.age >= 18 && player.age <= 23);
    const { player, terms, agreedFee } = fee.negotiation!;
    const want = terms!.want;
    const bonus = longDealBonusFloor(want, 8);
    expect(bonus).toBeGreaterThan(want.bonus);
    const belowPremium = offerTerms(fee, { ...want, years: 8 });
    expect(belowPremium?.negotiation?.terms?.note).toContain('up front');
    const poor = offerTerms({ ...fee, budget: agreedFee! + want.bonus }, { ...want, years: 8, bonus });
    expect(poor?.negotiation?.terms?.note).toContain('more than the budget');
    let signed: CareerState | null = null;
    render(<Screen career={fee} market={market} onProposeTerms={terms => { signed = offerTerms(fee, terms); }} />);
    fireEvent.click(currentDeal().getByRole('button', { name: '8y' }));
    expect(screen.getByLabelText('Signing bonus in millions')).toHaveValue(bonus);
    fireEvent.click(currentDeal().getByRole('button', { name: `${want.years}y` }));
    expect(screen.getByLabelText('Signing bonus in millions')).toHaveValue(want.bonus);
    fireEvent.click(currentDeal().getByRole('button', { name: '8y' }));
    fireEvent.click(currentDeal().getByRole('button', { name: 'Put it to him' }));
    expect(signed?.squad.find(p => p.name === player.name)).toMatchObject({
      contractYears: 8, signedTerms: { years: 8, wage: want.wage },
    });
    expect(signed?.budget).toBeCloseTo(fee.budget - agreedFee! - bonus);
  }, 15_000);

  it('rejects overlong terms for a minor and keeps the existing standard limit in other divisions', () => {
    const { market, fee } = playDeal(false, player => player.age < 18);
    const { player, terms } = fee.negotiation!;
    expect(terms?.want.years).toBe(3);
    const proposed = offerTerms(fee, { ...terms!.want, years: 4, bonus: 20 });
    expect(proposed?.negotiation?.terms?.note).toContain('2 to 3 years');
    expect(proposed?.squad).toEqual(fee.squad);
    expect(contractLengthOptions(startCareer('Excelsior'), 20)).toEqual([2, 3, 4, 5, 6]);
    const relegated = { ...fee, leagueOverrides: { premier: [], championship: [fee.clubName] } };
    expect(contractLengthOptions(relegated, 21)).toEqual([2, 3, 4, 5, 6]);
    expect(contractLengthOptions(fee, 24)).toEqual([2, 3, 4, 5, 6]);
    const legacy = { ...fee, negotiation: { ...fee.negotiation!, terms: {
      ...terms!, want: { ...terms!.want, years: 4 },
    } } };
    let signed: CareerState | null = null;
    render(<Screen career={legacy} market={market} onProposeTerms={terms => { signed = offerTerms(legacy, terms); }} />);
    expect(screen.queryByRole('button', { name: '4y' })).toBeNull();
    expect(currentDeal().getByRole('button', { name: '3y' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(currentDeal().getByRole('button', { name: 'Put it to him' }));
    expect(signed?.squad.find(p => p.name === player.name)?.contractYears).toBe(3);
  }, 15_000);
  it('negotiates a ten-year adult deal in season six without changing the existing save rules', () => {
    const { market, fee } = playDeal(false, player => player.age >= 24);
    const career = { ...fee, season: 6, budget: 1000 };
    const { player, terms, agreedFee } = career.negotiation!;
    const want = terms!.want;
    const bonus = Math.round(want.bonus * 10 / want.years * 10) / 10;
    const proposal = { ...want, years: 10, bonus };
    expect(offerTerms(career, { ...proposal, years: 11 })?.negotiation?.terms?.note).toContain('2 to 10 years');
    expect(offerTerms(career, { ...proposal, bonus: bonus - 0.1 })?.negotiation?.terms?.note).toContain('up front');
    expect(offerTerms(career, { ...proposal, wage: want.wage - 1 })?.negotiation?.terms?.note).toContain('a week');
    expect(offerTerms(career, { ...proposal, wage: NaN })).toBeNull();
    const onProposeTerms = vi.fn();
    render(<Screen career={career} market={market} onProposeTerms={onProposeTerms} />);
    fireEvent.click(currentDeal().getByRole('button', { name: '10y' }));
    expect(screen.getByText(/Through summer 2041/)).toBeVisible();
    expect(screen.getByLabelText('Signing bonus in millions')).toHaveValue(bonus);
    fireEvent.change(screen.getByLabelText('Weekly wage in thousands'), { target: { value: want.wage - 1 } });
    expect(currentDeal().getByRole('button', { name: 'Put it to him' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Weekly wage in thousands'), { target: { value: want.wage } });
    fireEvent.click(currentDeal().getByRole('button', { name: 'Put it to him' }));
    expect(onProposeTerms).toHaveBeenCalledExactlyOnceWith(proposal);
    const signed = offerTerms(career, onProposeTerms.mock.calls[0][0])!;
    expect(signed.squad.find(p => p.name === player.name)).toMatchObject({
      contractYears: 10, signedTerms: { years: 10, wage: want.wage, season: 6 },
    });
    expect(signed.budget).toBeCloseTo(career.budget - agreedFee! - bonus);
    expect(signed.sandbox).toBeUndefined();
    expect(offerTerms(signed, proposal)).toBeNull();
  }, 20_000);
  it('carries the chosen appearance target through the fee table, reloaded personal terms and signed receipt', () => {
    const { market, open } = playDeal();
    let career = open;
    const onOffer = (amount: number, extras?: DealExtras) => { career = makeOffer(career, amount, extras)!; };
    const view = render(<Screen career={career} market={market} onOffer={onOffer} />);
    // Only the current deal owns these actions. Looking up every market
    // row's accessible name for a fee button dominated the full test run.
    const panel = within(screen.getByTestId('cm-deal-card'));
    const group = panel.getByRole('group', { name: 'Transfer add-ons' });
    fireEvent.click(within(group).getByRole('button', { name: '£5m' }));
    const when = panel.getByLabelText('When the add-on is paid');
    expect(when).toHaveValue('summer');
    fireEvent.change(when, { target: { value: '15' } });
    expect(screen.getByText('£2.8m', { selector: 'strong' })).toBeVisible();
    fireEvent.click(panel.getByText('Appearance fee rules and example'));
    expect(screen.getByText(/14 league starts and one substitute/)).toBeVisible();
    fireEvent.change(when, { target: { value: '5' } });
    expect(screen.getByText('£4m', { selector: 'strong' })).toBeVisible();
    fireEvent.click(within(group).getByRole('button', { name: 'None' }));
    expect(screen.queryByLabelText('When the add-on is paid')).toBeNull();
    fireEvent.click(within(group).getByRole('button', { name: '£5m' }));
    expect(screen.getByLabelText('When the add-on is paid')).toHaveValue('summer');
    fireEvent.change(panel.getByLabelText('When the add-on is paid'), { target: { value: '5' } });
    const cashQuote = panel.getByText(/the clubs could exchange/).textContent;
    fireEvent.click(panel.getByRole('button', { name: /^(Meet ask|Beat rival)/ }));
    expect(career.negotiation?.agreedExtras).toMatchObject({ addOn: 5, appearanceTrigger: 5 });
    const fee = career.negotiation!.agreedFee!;
    expect(cashQuote).toContain(`offers ${moneyIn(career)(fee)} at signing`);
    expect(cashQuote).toContain(`exchange ${moneyIn(career)(fee + 5)} in cash`);
    const terms = JSON.parse(JSON.stringify(career)) as CareerState;
    view.unmount();
    const reopened = render(<Screen career={terms} market={market} />);
    expect(screen.getByText(/Maximum transfer fee/)).toHaveTextContent('5 league appearances');
    career = offerTerms(terms, terms.negotiation!.terms!.want)!;
    reopened.rerender(<Screen career={career} market={market} />);
    expect(screen.getByTestId('cm-deal-slip')).toHaveTextContent('plus £5m after 5 league appearances');
    reopened.unmount();
    const receipt = render(<Screen career={JSON.parse(JSON.stringify(career))} market={market} />);
    expect(screen.getByText(/plus £5m after 5 league appearances/)).toBeVisible();
    receipt.unmount();
    render(<AppearanceFeeLedger career={career} />);
    fireEvent.click(screen.getByText('Transfer fee commitments'));
    expect(screen.getByRole('region')).toHaveTextContent('0 of 5 league appearances');
    expect(screen.getByRole('region')).toHaveTextContent('£5,000,000 depends on future appearances');
  });

  it('shows precise partial payments and keeps a former employer out of the current budget', () => {
    const { open } = playDeal();
    const agreed = makeOffer(open, open.negotiation!.theirAsk, { addOn: 5, appearanceTrigger: 5 })!;
    const signed = offerTerms(agreed, agreed.negotiation!.terms!.want)!;
    const original = signed.appearanceFees![0];
    const date = { season: signed.season, week: 5 };
    const earned = { ...original, lastAppearance: date, triggered: date, appearances: 5, status: 'due' as const };
    const lowBudget = { ...signed, budget: 7.37, appearanceFees: [earned] };
    settleAppearanceFees(lowBudget, date);
    const view = render(<AppearanceFeeLedger career={lowBudget} />);
    fireEvent.click(screen.getByText('Transfer fee commitments'));
    expect(screen.getByRole('region')).toHaveTextContent('paid £2,370,000 in appearance fees this season. £2,630,000 is due now');
    fireEvent.click(screen.getByText('Payment history'));
    expect(screen.getByRole('listitem')).toHaveTextContent('week 6 · £2,370,000 paid');
    view.rerender(<AppearanceFeeLedger career={{ ...lowBudget, clubName: original.seller }} />);
    expect(screen.getByRole('region')).toHaveTextContent('paid £0 in appearance fees this season. £0 is due now');
    expect(screen.getByRole('region')).toHaveTextContent(`£2,630,000 remains due from ${original.buyer}`);
    view.rerender(<AppearanceFeeLedger career={open} />);
    expect(screen.queryByText('Transfer fee commitments')).toBeNull();
    const future = JSON.parse(JSON.stringify({ ...original, version: 2 }));
    view.rerender(<AppearanceFeeLedger career={{ ...open, appearanceFees: [future] }} />);
    expect(screen.getByText(/This version cannot read the agreements/)).toBeVisible();
  });

  it('keeps the whole swap and the former club’s share in the bid and the terms budget', () => {
    const { market, open } = playDeal();
    const player = open.squad.filter(p => p.position !== 'GK' && canLeaveSquad(open, p))
      .sort((a, b) => sellValue(b) - sellValue(a))[0];
    const credit = Math.round(sellValue(player) * 8.5) / 10;
    const cut = Math.round(credit * 2) / 10;
    expect(cut).toBeGreaterThan(0);
    const career: CareerState = {
      ...open, budget: 1 + cut, exactTransferCosts: 1,
      squad: open.squad.map(p => p !== player ? p : { ...p, sellOnOwed: { club: 'Reading', pct: 20 } }),
    };
    const cash = moneyIn(career);
    const view = render(<Screen career={career} market={market} />);
    const picker = screen.getByLabelText('Part exchange player');
    fireEvent.change(picker, { target: { value: player.id } });
    const summary = screen.getByText(/counts for/);
    expect(summary).toHaveTextContent(cash(credit));
    expect(summary).toHaveTextContent(cash(cut));
    expect(summary).toHaveTextContent('Reading');
    const bid = screen.getByLabelText('Your bid in millions');
    fireEvent.change(bid, { target: { value: '1.1' } });
    expect(currentDeal().getByRole('button', { name: 'Offer it' })).toBeDisabled();
    fireEvent.change(bid, { target: { value: '1' } });
    expect(currentDeal().getByRole('button', { name: 'Offer it' })).toBeEnabled();
    const fee = makeOffer(career, 1, { swapId: player.id })!;
    const want = fee.negotiation!.terms!.want;
    const short = { ...fee, budget: Math.round((1 + cut + want.bonus) * 1e8 - 1) / 1e8 };
    view.rerender(<Screen career={short} market={market} />);
    fireEvent.click(currentDeal().getByRole('button', { name: 'Give him what he wants' }));
    expect(currentDeal().getByRole('button', { name: 'Put it to him' })).toBeDisabled();
    expect(screen.getByText(/short for the fee, sell-on and bonus/)).toHaveTextContent('0.01');
    const refused = offerTerms(short, want)!;
    expect(refused.negotiation!.terms!.note).toContain('Reading');
    expect(refused.squad).toEqual(short.squad);
    expect(refused.budget).toBe(short.budget);
  });

  it('offers the full eligible squad and completes a deal with a reserve', () => {
    const { market, open } = playDeal();
    const owned = open.squad.filter(player => canLeaveSquad(open, player))
      .sort((a, b) => sellValue(b) - sellValue(a));
    const reserve = owned.slice(11).find(player => !open.xiIds?.includes(player.id))!;
    expect(reserve).toBeDefined();

    let career = open;
    const onOffer = (amount: number, extras?: DealExtras) => {
      career = makeOffer(career, amount, extras)!;
    };
    const onProposeTerms: TransferScreenProps['onProposeTerms'] = terms => {
      career = offerTerms(career, terms)!;
    };
    const props = { market, onOffer, onProposeTerms };
    const view = render(<Screen career={career} {...props} />);
    const picker = currentDeal().getByRole<HTMLSelectElement>('combobox', { name: 'Part exchange player' });
    expect(Array.from(picker.options, option => option.value)).toEqual(['', ...owned.map(player => player.id)]);

    fireEvent.change(picker, { target: { value: reserve.id } });
    fireEvent.click(currentDeal().getByRole('button', { name: /^(Meet ask|Beat rival)/ }));
    expect(career.negotiation).toMatchObject({ phase: 'terms', agreedExtras: { swapId: reserve.id } });
    view.rerender(<Screen career={career} {...props} />);
    fireEvent.click(currentDeal().getByRole('button', { name: 'Give him what he wants' }));
    fireEvent.click(currentDeal().getByRole('button', { name: 'Put it to him' }));
    expect(career.negotiation?.status).toBe('agreed');
    expect(career.squad.some(player => player.id === reserve.id)).toBe(false);
    expect(career.goneNames).toContain(reserve.name);
  });

  it('slams DEAL DONE only after the flip, with the fee the save holds', () => {
    const { market, open, agreed } = playDeal();
    const neg = agreed.negotiation!;
    expect(typeof neg.agreedFee).toBe('number');

    const view = render(<Screen career={open} market={market} />);
    expect(statusWords(view.container)).toHaveTextContent('Negotiating');
    expect(count(view.container, 'cm-slam')).toBe(0);
    expect(count(view.container, 'cm-win-pulse')).toBe(0);
    expect(view.container.querySelector('[data-testid="cm-deal-slip"]')).toBeNull();

    view.rerender(<Screen career={agreed} market={market} />);
    expect(statusWords(view.container)).toHaveTextContent('DEAL DONE');
    expect(statusWords(view.container)).toHaveClass('cm-slam');
    expect(statusWords(view.container)!.tagName).toBe('SPAN');
    expect(card(view.container)).toHaveClass('cm-win-pulse');
    expect(card(view.container)!.tagName).toBe('DIV');
    expect(count(view.container, 'cm-loss-shake')).toBe(0);
    expect(count(view.container, 'cm-confetti')).toBe(0);

    const fee = view.container.querySelector('[data-testid="cm-deal-fee"]')!;
    expect(fee.textContent).toBe(moneyIn(agreed)(neg.agreedFee!));
    const slip = view.container.querySelector('[data-testid="cm-deal-slip"]')!;
    expect(slip).toHaveClass('cm-rise');
    expect(slip.textContent).toBe(
      `${neg.player.name} signs from ${neg.player.club} for ${moneyIn(agreed)(neg.agreedFee!)}.`,
    );

    /* The ledger row this deal wrote is the one that ticks in, and only it. */
    const fresh = view.container.querySelectorAll('[data-fresh-row]');
    expect(fresh.length).toBe(agreed.seasonSignings.length - open.seasonSignings.length);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh[0]).toHaveClass('cm-tick-in');
    expect(fresh[0].textContent).toContain(neg.player.name);
    expect(count(view.container, 'cm-tick-in')).toBe(fresh.length);

    /* No animated class ever sits on a control. */
    for (const b of view.container.querySelectorAll('button')) {
      expect(b.className).not.toMatch(/\bcm-(slam|rise|tick-in|win-pulse|loss-shake)\b/);
    }
  });

  it('plays nothing when the screen opens onto a deal that was already done', () => {
    const { market, open, agreed } = playDeal();
    const flipped = render(<Screen career={open} market={market} />);
    flipped.rerender(<Screen career={agreed} market={market} />);
    const atTheFlip = flipped.container.innerHTML;
    cleanup();

    const reopened = render(<Screen career={agreed} market={market} />);
    expect(statusWords(reopened.container)).toHaveTextContent('DEAL DONE');
    for (const cls of ['cm-slam', 'cm-win-pulse', 'cm-rise', 'cm-tick-in', 'cm-loss-shake']) {
      expect(count(reopened.container, cls)).toBe(0);
    }
    expect(reopened.container.querySelector('[data-fresh-row]')).toBeNull();
    /* The facts stay: the slip and its fee are there without the moment. */
    expect(reopened.container.querySelector('[data-testid="cm-deal-fee"]')!.textContent)
      .toBe(moneyIn(agreed)(agreed.negotiation!.agreedFee!));

    /* No layout shift, by construction: the moment adds classes that touch
       only opacity, transform and shadow, a delay, and two data attributes.
       Take those away and the two trees are the same tree. */
    const strip = (html: string) => html
      .replace(/ data-(deal-moment|fresh-row)="[^"]*"/g, '')
      .replace(/ style="animation-delay: [^"]*"/g, '')
      .replace(/ cm-(slam|win-pulse|rise|tick-in)(?=[ "])/g, '');
    expect(atTheFlip).not.toBe(reopened.container.innerHTML);
    /* Both sides go through the same strip: the kit's own style block names
       these classes in a comment, and it is the same block on both. */
    expect(strip(atTheFlip)).toBe(strip(reopened.container.innerHTML));
  });

  it('shakes once for a hijack and for a collapse, and never slams', () => {
    const { market, open } = playDeal();
    const rival = market.find(m => m.club !== open.negotiation!.player.club)!.club;
    const lost: Array<[Negotiation['status'], string, string]> = [
      ['hijacked', 'HIJACKED', `${rival} closed the deal while you hesitated.`],
      ['collapsed', 'DEAL COLLAPSED', 'They walked away from the table. Deal dead this window.'],
    ];
    for (const [status, words, note] of lost) {
      const gone = closed(open, status, note);
      const view = render(<Screen career={open} market={market} />);
      expect(count(view.container, 'cm-loss-shake')).toBe(0);
      view.rerender(<Screen career={gone} market={market} />);
      expect(statusWords(view.container)).toHaveTextContent(words);
      expect(card(view.container)).toHaveClass('cm-loss-shake');
      expect(card(view.container)!.tagName).toBe('DIV');
      expect(count(view.container, 'cm-loss-shake')).toBe(1);
      for (const cls of ['cm-slam', 'cm-win-pulse', 'cm-rise', 'cm-tick-in', 'cm-confetti']) {
        expect(count(view.container, cls)).toBe(0);
      }
      /* A lost deal has no slip and no ledger: there is no fee to state. */
      expect(view.container.querySelector('[data-testid="cm-deal-slip"]')).toBeNull();
      expect(view.container.querySelector('[data-testid="cm-season-business"]')).toBeNull();
      cleanup();

      /* Reopened onto the same lost deal: the words, and no sting. */
      const reopened = render(<Screen career={gone} market={market} />);
      expect(statusWords(reopened.container)).toHaveTextContent(words);
      expect(count(reopened.container, 'cm-loss-shake')).toBe(0);
      cleanup();
    }
  });

  it('states the extras the fee came with, as the save holds them', () => {
    const { market, open, agreed } = playDeal(true);
    const neg = agreed.negotiation!;
    const x = neg.agreedExtras!;
    expect(x.addOn).toBeGreaterThan(0);
    expect(x.sellOnPct).toBeGreaterThan(0);
    const swapped = open.squad.find(p => p.id === x.swapId)!;
    expect(agreed.squad.some(p => p.id === swapped.id)).toBe(false);

    const view = render(<Screen career={open} market={market} />);
    view.rerender(<Screen career={agreed} market={market} />);
    const cash = moneyIn(agreed);
    expect(view.container.querySelector('[data-testid="cm-deal-slip"]')!.textContent).toBe(
      `${neg.player.name} signs from ${neg.player.club} for ${cash(neg.agreedFee!)}, `
      + `plus ${cash(x.addOn!)} in add-ons, a ${x.sellOnPct} percent sell-on, ${swapped.name} going the other way.`,
    );
    /* Two rows arrived with this deal, him in and the other man out, and they
       tick in one after the other. */
    const fresh = [...view.container.querySelectorAll<HTMLElement>('[data-fresh-row]')];
    expect(fresh.map(r => r.textContent!.includes(neg.player.name) || r.textContent!.includes(swapped.name)))
      .toEqual([true, true]);
    expect(fresh.map(r => r.style.animationDelay)).toEqual(['0.6s', '0.82s']);
  });

  it('plays once: a later render keeps the node and a new negotiation is clean', () => {
    const { market, open, agreed } = playDeal();
    const view = render(<Screen career={open} market={market} />);
    view.rerender(<Screen career={agreed} market={market} />);
    const words = statusWords(view.container);
    const box = card(view.container);

    /* Something else on the save moves. Same deal, same nodes, so the browser
       has nothing to restart. */
    view.rerender(<Screen career={{ ...agreed, budget: agreed.budget }} market={market} />);
    expect(statusWords(view.container)).toBe(words);
    expect(card(view.container)).toBe(box);
    expect(words).toHaveClass('cm-slam');

    /* Back to the market, then a fresh table with somebody else. */
    view.rerender(<Screen career={{ ...agreed, negotiation: null }} market={market} />);
    expect(card(view.container)).toBeNull();
    view.rerender(<Screen career={open} market={market} />);
    expect(statusWords(view.container)).toHaveTextContent('Negotiating');
    for (const cls of ['cm-slam', 'cm-win-pulse', 'cm-rise', 'cm-tick-in', 'cm-loss-shake']) {
      expect(count(view.container, cls)).toBe(0);
    }
  });
});

describe('Club Manager purchase balances', () => {
  function brentford(exact = true) {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cash-terms-94'));
    const career = startCareer('Brentford', 'now', undefined, undefined, undefined, undefined, {
      marketFit: true, exactSaleBalance: 1, ...(exact && { exactTransferCosts: 1 as const }),
    });
    career.budget = 69.02;
    const market = buildMarket(career);
    random.mockReturnValue(0.61);
    return { career, find: (name: string) => market.find(p => p.name === name)! };
  }
  function talks(exact = true) {
    const { career, find } = brentford(exact);
    const player = find('Castello Lukeba');
    const open = startNegotiation(career, player)!;
    const fee = makeOffer(open, 45.2)!;
    const want = fee.negotiation!.terms!.want;
    expect(want.bonus).toBe(11.2);
    return { player, fee, want };
  }
  const reopen = (s: CareerState) => loadCareer(JSON.stringify(s))!;

  it('accepts exactly £56.4m for a £45.2m deal plus an £11.2m bonus once', () => {
    const { player, fee, want } = talks();
    const open = reopen({ ...fee, budget: 56.4 });
    const signed = reopen(offerTerms(open, want)!);
    expect(signed.negotiation?.status).toBe('agreed');
    expect(signed.budget).toBe(0);
    expect(signed.seasonSignings.at(-1)).toMatchObject({ name: player.name, fee: 45.2, bonus: 11.2 });
    expect(offerTerms(signed, want)).toBeNull();
    expect(open.budget).toBe(56.4);
  });

  it('explains a one-penny shortfall and lets the player change the offer', () => {
    const { player, fee, want } = talks();
    const short = { ...fee, budget: 56.39999999 };
    const declined = offerTerms(short, want)!;
    expect(declined.negotiation!.terms!.note).toContain('more than the budget');
    expect(declined.budget).toBe(short.budget);
    expect(declined.squad).toEqual(short.squad);
    const propose = vi.fn();
    const view = render(<Screen career={short} market={[player]} onProposeTerms={propose} />);
    expect(view.getByText(/£0\.01 short/)).toBeVisible();
    const submit = view.getByRole('button', { name: 'Put it to him' });
    expect(submit).toBeDisabled();
    fireEvent.change(view.getByLabelText('Signing bonus in millions'), { target: { value: '11.1' } });
    expect(submit).toBeEnabled();
    expect(view.queryByText(/£0\.01 short/)).toBeNull();
    fireEvent.click(submit);
    expect(propose).toHaveBeenCalledWith(expect.objectContaining({ bonus: 11.1 }));
  });

  it('charges only the agreed fee and player bonus on a clause or a straight purchase', () => {
    const { career, find } = brentford();
    const target = find('Anthony Gordon');
    const clause = reopen(payClause(career, target)!);
    expect(clause.budget).toBe(15.32);
    expect(clause.seasonSignings.at(-1)).toMatchObject({ fee: 39, bonus: 14.7 });
    expect(payClause(clause, target)).toBeNull();
    expect(payClause({ ...career, budget: 53.69999999 }, target)).toBeNull();
    expect(payClause({ ...career, budget: 53.7 }, target)?.budget).toBe(0);
    const direct = reopen(buyPlayer(career, find('Harry Kane'))!);
    expect(direct.budget).toBe(21.72);
    expect(direct.seasonSignings.at(-1)?.fee).toBe(47.3);
    expect(career.budget).toBe(69.02);
  });

  it('keeps the remainder through an incoming loan, purchase or early return', () => {
    const { career, find } = brentford();
    const loan = reopen(loanIn(career, find('António Silva'))!);
    expect(loan.budget).toBe(67.22);
    const player = loan.squad.find(p => p.name === 'António Silva')!;
    expect(player).toMatchObject({ onLoan: true, loanOptionFee: 25.9, loanBreakFee: 0.9 });
    const bought = reopen(exerciseLoanOption(loan, player.id)!);
    expect(bought.budget).toBe(41.32);
    expect(exerciseLoanOption(bought, player.id)).toBeNull();
    expect(breakLoan(bought, player.id)).toBeNull();
    const returned = reopen(breakLoan(loan, player.id)!);
    expect(returned.budget).toBe(66.32);
    expect(returned.squad.some(p => p.id === player.id)).toBe(false);
    expect(exerciseLoanOption(returned, player.id)).toBeNull();
    expect(breakLoan(returned, player.id)).toBeNull();
  });

  it('keeps the original costs for an earlier save with only the sales fix', () => {
    const { career, find } = brentford(false);
    const old = reopen(career);
    expect(old).not.toHaveProperty('exactTransferCosts');
    expect(old.exactSaleBalance).toBe(1);
    expect(buyPlayer(old, find('Harry Kane'))?.budget).toBe(21.7);
    expect(payClause(old, find('Anthony Gordon'))?.budget).toBe(15.3);
    const loan = loanIn(old, find('António Silva'))!;
    expect(loan.budget).toBe(67.2);
    const player = loan.squad.find(p => p.name === 'António Silva')!;
    expect(exerciseLoanOption(loan, player.id)?.budget).toBe(41.3);
    expect(breakLoan(loan, player.id)?.budget).toBe(66.3);
  });
});
