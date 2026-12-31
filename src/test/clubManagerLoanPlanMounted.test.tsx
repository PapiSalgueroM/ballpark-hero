import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CM_PARTIAL, SAVE_KEY, loanOutFee, loanOutPlayer, loanOutRefusal, loadCareer,
  recallLoanedPlayer, saveCareer, startCareer,
} from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { useClubManager } from '@/hooks/useClubManager';
import type { ClubManagerGame } from '@/hooks/useClubManager';
import { SLOTS_INDEX_KEY } from '@/lib/clubManagerSlots';
import { agreeLoanPlan, loanPlanLoans, loanPlanHistoryOf, loanPlanPreview, recallPlannedLoanee, reviewLoanPlan } from '@/lib/clubManagerLoanPlan';
import { loanDevelopmentOf } from '@/lib/clubManagerLoanDevelopment';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));
type Request = { playerId: string; hostClub: string; source: 'standard' | 'bid'; token: string };
type PlanApi = ClubManagerGame & {
  commitLoanPlan?: (make: (current: CareerState) => CareerState | null) => boolean;
};
let api: PlanApi;
let planCommitCalls = 0;
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const stream = (initial: number) => {
  let seed = initial;
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
};
let opening: CareerState;
function fixture() { return opening; }
function eligible(c: CareerState) {
  const player = c.squad.find(p => p.position !== 'GK' && loanOutRefusal(c, p.id) === null);
  expect(player).toBeTruthy();
  return player!;
}
function Harness() {
  const g = useClubManager() as PlanApi; api = g;
  // Like the game, wait for Resume before building the full transfer screen.
  if (!g.career || g.phase === 'boot' || g.phase === 'resume') return <p>Opening career</p>;
  const plans = { onCommitLoanPlan: g.commitLoanPlan ? (make: (current: CareerState) => CareerState | null) => {
    planCommitCalls += 1; return g.commitLoanPlan!(make);
  } : undefined };
  return <TransferScreen career={g.career} market={g.market}
    onNegotiate={g.negotiate} onOffer={g.offer} onWalk={g.walk} onDismissNegotiation={g.dismissNegotiation}
    onClause={g.clause} onLoan={g.loan} onAcceptBid={g.acceptIncomingBid}
    onRejectBid={g.rejectIncomingBid} onSetStatus={g.setStatus} onLoanOut={g.loanOut}
    onProposeTerms={g.proposeTerms} onBuyLoanee={g.buyLoanee} onEndLoanEarly={g.endLoanEarly}
    onRecallLoanee={g.recallLoanee} deskNote={g.deskNote} onClearNote={g.clearDeskNote} {...plans} />;
}
async function mountCareer(c: CareerState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(c));
  const view = render(<Harness />);
  await waitFor(() => expect(api.phase).toBe('resume'));
  act(() => api.resume());
  await waitFor(() => expect(api.phase).toBe('hub'));
  return view;
}
// Keep role and accessible name checks local to the controls under
// test. Scanning every transfer and roster action during a lazy import
// monopolises the event loop and delays the render we're waiting for.
// The select list contains the entire world. Locate its accessible group once
// per mount. Re-query on unmount or a switch away from Sell.
let activePlanner: HTMLElement | undefined;
function planner() {
  if (!activePlanner?.isConnected) activePlanner = screen.getByRole('group', { name: 'Loan planner' });
  return within(activePlanner);
}
const sections = () => within(screen.getByRole('group', { name: 'Transfer sections' }));
async function openPlan() {
  const sell = sections().getByRole('button', { name: /^Sell/ });
  await act(async () => { fireEvent.click(sell); });
  // The first Sell visit fetches the loan planner through React.lazy.
  fireEvent.click(await planner().findByRole('button', { name: /^Loan plan/ }, { timeout: 10_000 }));
}
/** waitAWeek is the unemployment action. This drives the actual club calendar and its report. */
async function advanceCalendarEntry() {
  const before = api.career!.week;
  await act(async () => { api.quickPlay(); });
  await waitFor(() => expect(api.career!.week).toBeGreaterThan(before));
  if (api.phase === 'matchResult') act(() => api.continueFromReport());
  await waitFor(() => expect(api.phase).toBe('hub'));
  expect(api.career!.wilderness).toBeFalsy();
}
function selectStandard(playerId: string, hostClub = 'Ajax') {
  fireEvent.change(planner().getByRole('combobox', { name: 'Loan plan player' }), { target: { value: playerId } });
  fireEvent.change(planner().getByRole('combobox', { name: 'Loan plan host' }), { target: { value: hostClub } });
  fireEvent.click(planner().getByRole('button', { name: 'Preview terms' }));
}
function confirm() { fireEvent.click(planner().getByRole('button', { name: 'Confirm loan plan' })); }
function planOf(c: CareerState) {
  return loanPlanLoans(c)[0]?.development;
}
// Compile the real lazy card during suite setup. Each case still opens it
// from Sell and waits for the same accessible controls, including on reload.
beforeAll(async () => { await import('@/components/club-manager/LoanPlanCard'); });
beforeEach(() => {
  localStorage.clear(); planCommitCalls = 0;
  vi.spyOn(Math, 'random').mockImplementation(stream(1079));
  vi.spyOn(Date, 'now').mockReturnValue(1791360000000);
  Element.prototype.scrollIntoView = vi.fn();
  opening = startCareer('Everton');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

describe('Loan plan through the actual transfer screen and saved hook', () => {
  describe('With a saved offer from Ajax', () => {
    let view: Awaited<ReturnType<typeof mountCareer>>;
    let p: ReturnType<typeof eligible>;
    // Restore the offered career as the fixture. The test still enters Sell,
    // signs on the real hook and performs its own full unmount and reload.
    beforeEach(async () => {
      const c = fixture();
      p = eligible(c);
      c.incomingBids = [{ playerId: p.id, playerName: p.name, club: 'Ajax', offer: 5.5, status: 'open', loan: true }];
      view = await mountCareer(c);
    });

    it('previews a straight loan, preserves the incoming bid terms and reloads the signed deal', async () => {
      await openPlan();
      const toggle = planner().getByRole('checkbox', { name: /Straight loan/ });
      fireEvent.click(toggle); selectStandard(p.id);
      expect(screen.getByTestId('loan-plan-preview')).toHaveTextContent('No purchase option.');
      fireEvent.click(planner().getByRole('button', { name: 'Use current loan offer' }));
      expect(toggle).not.toBeChecked();
      expect(screen.getByTestId('loan-plan-preview')).toHaveTextContent(/Purchase option/);
      fireEvent.click(toggle);
      expect(screen.queryByTestId('loan-plan-preview')).toBeNull();
      fireEvent.click(planner().getByRole('button', { name: 'Preview terms' })); confirm();
      await waitFor(() => expect(planOf(api.career!)).toBeTruthy());
      expect(api.career!.loanedOut![0].optionFee).toBeUndefined();
      expect(api.career!.loanedOut![0].fee).toBe(loanOutFee(p, 'straight'));
      view.unmount();
      render(<Harness />);
      await waitFor(() => expect(api.phase).toBe('resume')); act(() => api.resume()); await openPlan();
      expect(screen.getByTestId('loan-plan-active')).toHaveTextContent('No purchase option.');
    });
  });

  it('keeps a default explicit-host loan free of plan metadata and additional random draws', () => {
    const c = fixture(), p = eligible(c);
    const run = () => {
      const values: number[] = [], rng = stream(731);
      vi.mocked(Math.random).mockImplementation(() => { const value = rng(); values.push(value); return value; });
      const next = loanOutPlayer(clone(c), p.id, 'Ajax', loanOutFee(p))!;
      return { next, values };
    };
    const a = run();
    expect(a.values).toEqual([]);
    expect(a.next.loanedOut).toHaveLength(1);
    expect(planOf(a.next)).toBeUndefined();
    expect(saveCareer(a.next)).toBe(true);
    expect(planOf(loadCareer()!)).toBeUndefined();
  });

  it('shows rules and a worked example before confirmation, and cancel saves nothing', async () => {
    await mountCareer(fixture()); const before = JSON.stringify(api.career), disk = localStorage.getItem(SAVE_KEY);
    await openPlan();
    expect(screen.getByTestId('loan-plan-rules')).toHaveTextContent('For example');
    expect(screen.getByTestId('loan-plan-rules')).toHaveTextContent('does not add a growth bonus');
    expect(screen.queryByRole('button', { name: 'Confirm loan plan' })).toBeNull();
    fireEvent.click(planner().getByRole('button', { name: 'Back from loan plan' }));
    expect(screen.queryByTestId('loan-plan-body')).toBeNull();
    expect(JSON.stringify(api.career)).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
    fireEvent.click(await planner().findByRole('button', { name: /^Loan plan/ }));
    fireEvent.click(planner().getByRole('button', { name: 'Loan plan rules' }));
    expect(screen.queryByTestId('loan-plan-rules')).toBeNull();
    fireEvent.click(planner().getByRole('button', { name: 'Loan plan rules' }));
    expect(screen.getByTestId('loan-plan-rules')).toBeVisible();
  });

  it('confirms the real standard loan terms and restores the plan after actual unmount/reload', async () => {
    const view = await mountCareer(fixture()), p = eligible(api.career!), before = api.career!;
    const expectedFee = loanOutFee(p);
    await openPlan(); selectStandard(p.id);
    expect(screen.getByTestId('loan-plan-preview')).toHaveTextContent('Projected opportunity');
    confirm();
    await waitFor(() => expect(planOf(api.career!)).toBeTruthy());
    expect(api.career!.budget).toBe(Math.round((before.budget + expectedFee) * 10) / 10);
    expect(api.career!.loanedOut![0]).toMatchObject({ club: 'Ajax', fee: expectedFee });
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(api.career));
    const record = clone(planOf(api.career!)); view.unmount();
    const reopened = render(<Harness />);
    await waitFor(() => expect(api.phase).toBe('resume')); act(() => api.resume());
    await openPlan();
    expect(planOf(api.career!)).toEqual(record);
    expect(screen.getByTestId('loan-plan-active')).toHaveTextContent(p.name);
    reopened.unmount();
  });

  it('uses the actual existing incoming loan bid price and removes that accepted bid', async () => {
    const c = fixture(), p = eligible(c), fee = loanOutFee(p);
    c.incomingBids = [{ playerId: p.id, playerName: p.name, club: 'Ajax', offer: fee, status: 'open', loan: true }];
    await mountCareer(c); await openPlan();
    fireEvent.change(planner().getByLabelText('Loan plan player'), { target: { value: p.id } });
    fireEvent.click(planner().getByRole('button', { name: 'Use current loan offer' })); confirm();
    await waitFor(() => expect(planOf(api.career!)).toBeTruthy());
    expect(api.career!.loanedOut![0].fee).toBe(fee);
    expect(api.career!.incomingBids?.some(b => b.playerId === p.id)).toBe(false);
    expect(api.career!.budget).toBe(Math.round((c.budget + fee) * 10) / 10);
  });

  it('rejects a displayed bid after the real bid has been withdrawn', async () => {
    const c = fixture(), p = eligible(c);
    c.incomingBids = [{ playerId: p.id, playerName: p.name, club: 'Ajax', offer: loanOutFee(p), status: 'open', loan: true }];
    await mountCareer(c); await openPlan();
    fireEvent.change(planner().getByLabelText('Loan plan player'), { target: { value: p.id } });
    fireEvent.click(planner().getByRole('button', { name: 'Use current loan offer' }));
    act(() => api.rejectIncomingBid(p.id));
    const before = JSON.stringify(api.career); confirm();
    expect(JSON.stringify(api.career)).toBe(before); expect(planOf(api.career!)).toBeUndefined();
    expect(screen.getByRole('status')).toHaveTextContent('changed');
  });

  it('shows unknown host data honestly and refuses an opt-in record on a partial host', async () => {
    const c = fixture(), p = eligible(c);
    await mountCareer(c); await openPlan();
    const select = planner().getByLabelText('Loan plan host') as HTMLSelectElement;
    const host = [...select.options].map(option => option.value).find(club => CM_PARTIAL.includes(club));
    expect(host).toBeTruthy();
    selectStandard(p.id, host!);
    expect(screen.getByRole('status')).toHaveTextContent('coverage is thin');
    expect(screen.getByRole('status')).toHaveAttribute('data-cm-partial', 'CM_PARTIAL');
    expect(screen.queryByRole('button', { name: 'Confirm loan plan' })).toBeNull();
    expect(planOf(api.career!)).toBeUndefined();
  });

  it('saves a real weekly review without inventing host minutes or changing the player rating', async () => {
    await mountCareer(fixture()); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id); confirm();
    await waitFor(() => expect(planOf(api.career!)).toBeTruthy());
    const rating = api.career!.loanedOut![0].player.rating;
    await advanceCalendarEntry();
    await waitFor(() => expect(api.career!.week).toBeGreaterThan(0));
    fireEvent.click(planner().getByRole('button', { name: 'Review loan plan' }));
    await waitFor(() => expect(planOf(api.career!)!.review).toBeTruthy());
    expect(api.career!.loanedOut![0].player.rating).toBe(rating);
    expect(planOf(api.career!)!.review!.ratingChange).toBe(0);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(api.career));
    expect(screen.getByTestId('loan-plan-active')).not.toHaveTextContent('minutes played');
    const history = loanPlanHistoryOf(api.career!)!;
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ kind: 'check-in', observedWeek: api.career!.week, rating, ratingChange: 0 });
    expect(screen.getByTestId('loan-plan-history')).toHaveTextContent('Recorded check-ins and recalls');
    expect(screen.getByTestId('loan-plan-history')).toHaveTextContent('A normal loan return adds no entry');
    /* Release BS fix BS-cm416-1: ratings only move in the summer, so an in season check-in can
       only ever see 0. The card says when his loan growth lands instead of a column of zeros. */
    expect(screen.getByTestId('loan-plan-active')).toHaveTextContent(`Rated ${rating} while away; any growth from the loan is added when he comes home in the summer.`);
    expect(screen.getByTestId('loan-plan-active')).not.toHaveTextContent('Rating change');
    expect(screen.getByTestId('loan-plan-history')).toHaveTextContent(`Rated ${rating}, recorded in`);
    expect(screen.getByTestId('loan-plan-history')).not.toHaveTextContent(`Rating ${rating} to ${rating}`);
    const sameWeek = api.career, disk = localStorage.getItem(SAVE_KEY);
    fireEvent.click(planner().getByRole('button', { name: 'Review loan plan' }));
    expect(api.career).toBe(sameWeek); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
    expect(loanPlanHistoryOf(api.career!)).toEqual(history);
  });

  it('recalls through the existing engine, pays its fee and retains the one-loan season stamp', async () => {
    await mountCareer(fixture()); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id); confirm();
    await waitFor(() => expect(planOf(api.career!)).toBeTruthy());
    const fee = api.career!.loanedOut![0].recallFee!, budget = api.career!.budget;
    expect(screen.queryByRole('button', { name: /^Recall ·/ })).toBeNull();
    const beforeRecallCommits = planCommitCalls;
    fireEvent.click(planner().getByRole('button', { name: 'Recall planned player' }));
    expect(planCommitCalls).toBe(beforeRecallCommits + 1);
    await waitFor(() => expect(api.career!.loanedOut).toHaveLength(0));
    expect(api.career!.budget).toBe(Math.round((budget - fee) * 10) / 10);
    const returned = api.career!.squad.find(x => x.name === p.name)!;
    expect(returned.loanOutSeason).toBe(api.career!.season);
    expect(loanOutRefusal(api.career!, returned.id)).toContain('once this season');
    expect(screen.getByTestId('loan-plan-history')).toHaveTextContent('Recorded check-ins and recalls');
    expect(loanPlanHistoryOf(api.career!)![0].kind).toBe('recalled');
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(api.career));
  });

  it('refuses all plan mutations after another manager slot becomes active', async () => {
    await mountCareer(fixture()); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id);
    const before = api.career, disk = localStorage.getItem(SAVE_KEY);
    localStorage.setItem(SLOTS_INDEX_KEY, JSON.stringify({ active: 2 }));
    confirm();
    expect(api.career).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
    expect(planOf(api.career!)).toBeUndefined();
  });

  it('does not commit a loan in memory when actual persistence fails', async () => {
    await mountCareer(fixture()); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id);
    const before = JSON.stringify(api.career), disk = localStorage.getItem(SAVE_KEY);
    const setter = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    try {
      confirm();
      expect(JSON.stringify(api.career)).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
      expect(api.saveFailed).toBe(true); expect(planOf(api.career!)).toBeUndefined();
    } finally { setter.mockRestore(); }
  });

  it('rejects a real displayed quote after the saved date advances', async () => {
    await mountCareer(fixture()); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id);
    const element = screen.getByTestId('loan-plan-preview');
    const request: Request = { playerId: element.getAttribute('data-player')!, hostClub: element.getAttribute('data-host')!,
      source: element.getAttribute('data-source') as Request['source'], token: element.getAttribute('data-token')! };
    const week = api.career!.week; await advanceCalendarEntry();
    await waitFor(() => expect(api.career!.week).toBeGreaterThan(week));
    expect(api.career!.transferWindow).not.toBeNull();
    const before = JSON.stringify(api.career), disk = localStorage.getItem(SAVE_KEY);
    act(() => expect(api.commitLoanPlan!(current => agreeLoanPlan(current, request))).toBe(false));
    expect(JSON.stringify(api.career)).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
  });

  it('refuses confirmation after an actual window close even with its old displayed token', async () => {
    const c = fixture(); c.windowWeeksLeft = 1;
    await mountCareer(c); const p = eligible(api.career!);
    await openPlan(); selectStandard(p.id);
    const element = screen.getByTestId('loan-plan-preview');
    const request: Request = { playerId: element.getAttribute('data-player')!, hostClub: element.getAttribute('data-host')!,
      source: element.getAttribute('data-source') as Request['source'], token: element.getAttribute('data-token')! };
    await advanceCalendarEntry();
    await waitFor(() => expect(api.career!.transferWindow).toBeNull());
    expect(screen.getByRole('button', { name: 'Confirm loan plan' })).toBeDisabled();
    const before = JSON.stringify(api.career), disk = localStorage.getItem(SAVE_KEY);
    act(() => expect(api.commitLoanPlan!(current => agreeLoanPlan(current, request))).toBe(false));
    expect(JSON.stringify(api.career)).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
  });

  it('keeps an unsupported saved plan unavailable and refuses plan review or recall', async () => {
    const c = fixture(), p = eligible(c), old = loanOutPlayer(c, p.id, 'Ajax')!;
    (old.loanedOut![0] as unknown as { development: unknown }).development = { version: 2 };
    await mountCareer(old); await openPlan();
    expect(screen.getByTestId('loan-plan-active')).toHaveTextContent('unavailable');
    expect(screen.queryByRole('button', { name: 'Review loan plan' })).toBeNull();
    const before = JSON.stringify(api.career), disk = localStorage.getItem(SAVE_KEY);
    act(() => {
      expect(api.commitLoanPlan!(current => reviewLoanPlan(current, p.id))).toBe(false);
      expect(api.commitLoanPlan!(current => recallPlannedLoanee(current, p.id, 'unsupported'))).toBe(false);
    });
    expect(JSON.stringify(api.career)).toBe(before); expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
  });


  it('keeps actual legacy recall available for malformed optional plan metadata', async () => {
    const c = fixture(), p = eligible(c), old = loanOutPlayer(c, p.id, 'Ajax')!;
    (old.loanedOut![0] as unknown as { development: unknown }).development = { version: 2 };
    await mountCareer(old);
    fireEvent.click(sections().getByRole('button', { name: /^Sell/ }));
    const before = clone(api.career!), fee = before.loanedOut![0].recallFee!;
    const expected = recallLoanedPlayer(clone(before), p.id)!;
    expect(expected).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Recall ·/ }));
    await waitFor(() => expect(api.career!.loanedOut).toHaveLength(0));
    expect(planCommitCalls).toBe(0);
    expect(api.career!.budget).toBe(Math.round((before.budget - fee) * 10) / 10);
    expect(api.career).toEqual(expected);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(api.career));
  });

  it('keeps actual legacy recall available for a schema-valid foreign loan record', async () => {
    const c = fixture(), foreign = eligible(c), preview = loanPlanPreview(c, foreign.id, 'Ajax', 'standard');
    expect(preview).toBeTruthy();
    const planned = agreeLoanPlan(clone(c), preview!)!;
    expect(planned).toBeTruthy();
    const p = c.squad.find(player => player.id !== foreign.id && player.position !== 'GK'
      && loanOutRefusal(c, player.id) === null)!;
    expect(p).toBeTruthy();
    const old = loanOutPlayer(clone(c), p.id, 'Ajax', loanOutFee(p))!;
    loanPlanLoans(old)[0].development = clone(loanPlanLoans(planned)[0].development);
    const record = loanDevelopmentOf(loanPlanLoans(old)[0].development);
    expect(record).toBeTruthy();
    expect(recallPlannedLoanee(old, p.id, record!.id)).toBeNull();
    await mountCareer(old);
    fireEvent.click(sections().getByRole('button', { name: /^Sell/ }));
    const before = clone(api.career!), fee = before.loanedOut![0].recallFee!;
    const expected = recallLoanedPlayer(clone(before), p.id)!;
    expect(expected).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Recall ·/ }));
    await waitFor(() => expect(api.career!.loanedOut).toHaveLength(0));
    expect(planCommitCalls).toBe(0);
    expect(api.career!.budget).toBe(Math.round((before.budget - fee) * 10) / 10);
    expect(api.career).toEqual(expected);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(api.career));
  });

});
