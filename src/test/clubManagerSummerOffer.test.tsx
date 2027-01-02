import { summerFinanceQuote, summerOfferBudget } from '@/lib/clubManagerSummerForecast';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { FreeAgentPool } from '@/components/club-manager/FreeAgentPool';
import {
  ensureEraRosters, heldPositions, recordActualRosterTransfer, freeAgentBlock, freeAgentTerms, freeAgentsAtCurrentRatings, loadCareer, offerSummerStart, signFreeAgent,
  startCareer, startNextSeason, wageBill, type CareerState,
} from '@/lib/clubManager';
import { offerIdentity, withdrawSummerOffer } from '@/lib/clubManagerSummerOffer';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { worldRosterOwner, worldRosterView } from '@/lib/clubManagerWorldRoster';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('summer-offer')); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function reopen(state: CareerState) {
  const saved = loadCareer(JSON.stringify(state));
  if (!saved) throw new Error('Could not reopen the summer offer save');
  return saved;
}

function fixture() {
  const c = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, { exactTransferCosts: 1 });
  c.budget = 70.23;
  c.wageCap = 20000;
  const f = freeAgentsAtCurrentRatings(c).find(row => row.generated && !freeAgentBlock(c, row))!;
  const quote = { club: c.clubName, season: c.season, name: f.name, identity: offerIdentity(c.season, f),
    ...freeAgentTerms(f, c, 4) };
  const submit = (state = c) => offerSummerStart(state, quote);
  return { c, f, quote, submit };
}

it('waits for the actual summer, charges one bonus and starts the full contract then', () => {
  const { c, f, quote, submit } = fixture();
  const before = JSON.stringify(c);
  const pending = reopen(submit()!);
  expect(JSON.stringify(c)).toBe(before);
  expect(pending.summerOffer).toEqual(quote);
  expect(pending.budget).toBe(c.budget);
  expect(wageBill(pending)).toBe(wageBill(c));
  expect(pending.squad.some(p => p.name === f.name)).toBe(false);
  expect(submit(pending)).toBeNull();
  const summer = reopen(startNextSeason(pending));
  const player = summer.squad.filter(p => p.name === f.name);
  expect(player).toHaveLength(1);
  expect(player[0]).toMatchObject({ age: f.age + 1, contractYears: 4, wage: quote.wage });
  expect(summer.summerOffer).toBeUndefined();
  expect(summer.seasonSignings).toEqual([{ dir: 'in', name: f.name, fee: 0, bonus: quote.fee }]);
  expect(summer.budget).toBeCloseTo(summer.summerBudget!.opening - quote.fee, 7);
  expect(summer.freeAgents!.some(row => row.name === f.name)).toBe(false);
  expect(summer.aiHeadlines[0]).toContain('accepted your summer offer');
  const later = reopen(startNextSeason(summer));
  expect(later.squad.find(p => p.name === f.name)?.contractYears).toBe(3);
  expect(later.seasonSignings).toEqual([]);
  expect(later.transferLog?.filter(row => row.name === f.name)).toHaveLength(1);
});

it('supports withdrawing and signing now, but rejects stale or duplicate requests', () => {
  const { c, f, submit, quote } = fixture();
  const pending = reopen(submit()!);
  expect(withdrawSummerOffer(pending, { ...quote, years: 2 })).toBeNull();
  expect(withdrawSummerOffer(pending, quote)?.summerOffer).toBeUndefined();
  expect(submit({ ...c, freeAgents: [...c.freeAgents!, f] })).toBeNull();
  for (const changes of [{ extra: -1 }, { extra: 100 }, { club: 'Chelsea' }, { season: 3 }, { years: 11 }, { identity: 'other' }, { wage: 1e6 }, { fee: NaN }]) {
    expect(offerSummerStart(c, { ...quote, ...changes })).toBeNull();
  }
  for (const changes of [{ sacked: true }, { retired: true }, { week: c.calendar.length },
    { pendingMove: { club: 'Chelsea', blurb: '' } }]) {
    expect(submit({ ...c, ...changes } as CareerState)).toBeNull();
  }
  const now = reopen(signFreeAgent(pending, f.name, 4)!);
  expect(now.summerOffer).toBeUndefined();
  expect(now.budget).toBeCloseTo(c.budget - quote.fee, 7);
  expect(startNextSeason(now).seasonSignings).toEqual([]);
});

it('rechecks wages, the new asking price and identity without charging a failed deal', () => {
  const { c, f, quote, submit } = fixture();
  const pending = reopen(submit({ ...c, wageCap: 1, budget: 0 })!);
  const changed = { ...pending, wageCap: c.wageCap,
    freeAgents: pending.freeAgents!.map(row => row.name === f.name ? { ...row, wage: quote.wage + 1 } : row) };
  for (const [state, reason] of [[pending, 'wages'], [changed, 'more than you offered']] as const) {
    const summer = reopen(startNextSeason(state));
    expect(summer.summerOffer).toBeUndefined();
    expect(summer.budget).toBe(summer.summerBudget!.opening);
    expect(summer.aiHeadlines[0]).toContain(reason);
    expect(summer.seasonSignings).toEqual([]);
    expect(summer.freeAgents!.some(row => row.name === f.name)).toBe(true);
  }
  for (const changes of [{ season: 99 }, { identity: '' }, { wage: 0 }, { fee: -1 }, { years: 11 }]) {
    expect(reopen({ ...pending, summerOffer: { ...quote, ...changes } }).summerOffer).toBeUndefined();
  }
  expect(reopen({ ...pending, freeAgents: [{ ...f, age: f.age + 1 }] }).summerOffer).toBeUndefined();
});

it('leaves the offer behind at both an immediate appointment and an agreed summer move', () => {
  const { c, f, submit } = fixture();
  const club = 'Chelsea';
  const job = { cooldowns: [], sentSeason: c.season, sent: 1, summerMove: null };
  const pending = reopen(submit()!);
  const now = joinClubNow({ ...pending, jobHunt: { ...job, open: {
    club, league: 'premier', tier: 1, season: c.season, week: c.week, matchesLeft: 0, roll: 0, status: 'accepted',
  } } });
  expect(now?.clubName).toBe(club);
  expect(now?.summerOffer).toBeUndefined();
  const move = { ...job, open: null, summerMove: { club, blurb: 'Next summer' } };
  expect(submit({ ...c, jobHunt: move })).toBeNull();
  const booked = reopen({ ...pending, jobHunt: move });
  const next = reopen(startNextSeason(booked));
  expect(next.clubName).toBe(club);
  expect(next.summerOffer).toBeUndefined();
  expect(next.aiHeadlines[0]).toContain('changed clubs');
  expect(next.squad.some(p => p.name === f.name)).toBe(false);
  expect(next.seasonSignings).toEqual([]);
});

it('quotes the selected years, persists only on confirmation and allows withdrawal from the same desk', () => {
  const { c, f, quote } = fixture();
  let state = c;
  let writes = 0;
  const desk = () => <FreeAgentPool career={state} onSignFreeAgent={vi.fn()} initialQuery={f.name}
    onCommit={make => {
      writes++;
      const next = make(state);
      if (!next) return false;
      state = reopen(next);
      return true;
    }} />;
  const view = render(desk());
  fireEvent.change(screen.getByLabelText('Contract length for ' + f.name), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Offer next summer' }));
  fireEvent.change(screen.getByLabelText('Spending limit'), { target: { value: '10' } });
  expect(writes).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Send summer offer' }));
  view.rerender(desk());
  expect(state.summerOffer).toEqual({ ...quote, extra: 10 });
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw offer' }));
  expect(state.summerOffer).toBeUndefined();
  expect(writes).toBe(2);
});

it('keeps the original key and secondary positions on a real 2010 free agent through summer', async () => {
  await ensureEraRosters('era2010');
  const open = (club: string) => startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, latestRosters: true, inSeasonRatings: true,
  });
  const former = open('Bologna').squad.find(p => p.name === 'Federico Casarini')!;
  const state = recordActualRosterTransfer(open('Arsenal'), {
    ...former, contractYears: 0, verifiedPositions: undefined,
  }, 'Bologna', null, 'release');
  const record = worldRosterView(state)!.records.find(r => r.origin.name === former.name)!;
  const agent = { worldRosterKey: record.key, name: former.name, position: former.position, age: former.age,
    rating: former.rating, value: former.value, reason: 'expired' as const, since: state.season };
  state.freeAgents = [agent];
  state.wageCap = 20000;
  const quote = { name: agent.name, season: state.season, club: state.clubName,
    identity: offerIdentity(state.season, agent), ...freeAgentTerms(agent, state, 4) };
  const strict = reopen(offerSummerStart(state, quote)!);
  const declined = startNextSeason(strict);
  expect(declined.aiHeadlines[0]).toContain('more than you offered');
  expect(worldRosterOwner(declined, record.key)).toBeNull();
  const pending = reopen(offerSummerStart(state, { ...quote, extra: 25 })!);
  const summer = reopen(startNextSeason(pending));
  expect(summer.aiHeadlines[0]).toContain('accepted your summer offer');
  expect(summer.seasonSignings).toEqual([{ dir: 'in', name: agent.name, fee: 0, bonus: 1.6 }]);
  expect(worldRosterOwner(summer, record.key)).toBe('Arsenal');
  expect(summer.freeAgents?.some(p => p.name === agent.name)).toBe(false);
  const signed = summer.squad.filter(p => p.name === agent.name);
  expect(signed).toHaveLength(1);
  expect(signed[0]).toMatchObject({ worldRosterKey: record.key, contractYears: 4, wage: 9, age: agent.age + 1 });
  expect(heldPositions(signed[0])).toEqual(['CM', 'CAM', 'LM', 'RB', 'RM']);
});

it('leaves the conditional bonus out of debt and compares both reserves after other commitments', () => {
  const { c, quote } = fixture();
  const pending = reopen(offerSummerStart(c, { ...quote, extra: 25 })!);
  const original = JSON.stringify(pending);
  const fee = quote.fee;
  const cap = Math.floor(Math.round(fee * 1_000_000) * 1.25) / 1_000_000;
  for (const finish of [1, 10, 20]) {
    for (const deal of [undefined, { cashNow: 2, guaranteedNextSummer: 3 }]) {
      const ordinary = summerFinanceQuote(c, finish, deal)!;
      const { conditional, ...rest } = summerFinanceQuote(pending, finish, deal)!;
      expect(rest).toEqual(ordinary);
      expect(conditional?.atQuote).toBeCloseTo(ordinary.opening - fee, 7);
      expect(conditional?.atLimit).toBeCloseTo(ordinary.opening - cap, 7);
      expect(conditional?.limit.fee).toBe(cap);
      expect(conditional?.limit.wage).toBe(Math.floor(quote.wage * 1.25));
    }
  }
  expect(summerOfferBudget(pending, cap, 2)).toMatchObject({ atLimit: 0, afterBuybacks: -2 });
  expect(summerOfferBudget(pending, cap - 0.00000001, 0)?.atLimit).toBe(-0.00000001);
  expect(summerOfferBudget(pending, cap + 0.00000001, 0)?.atLimit).toBe(0.00000001);
  expect(summerOfferBudget({ ...pending, exactTransferCosts: undefined }, fee + 0.23, 0)?.atQuote).toBe(0.2);
  expect(summerOfferBudget({ ...pending, season: 2 }, cap, 0)).toBeUndefined();
  expect(summerOfferBudget({ ...pending, clubName: 'Fulham' }, cap, 0)).toBeUndefined();
  expect(JSON.stringify(pending)).toBe(original);
  const withdrawn = withdrawSummerOffer(pending, pending.summerOffer!)!;
  expect(summerFinanceQuote(withdrawn, 5)).toEqual(summerFinanceQuote(c, 5));
});
