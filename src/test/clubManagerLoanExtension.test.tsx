import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { LoanExtensionCard } from '@/components/club-manager/LoanExtensionCard';
import {
  activeLoans, nextFixture, playNextEntry, breakLoan, buildMarket, buyPlayer, doorRefusal, exerciseLoanOption, loadCareer, loanExtensionOffer,
  loanIn, recallLoanedPlayer, requestLoanExtension, startCareer, startNextSeason, worldRosterFor, type CareerState,
} from '@/lib/clubManager';
import { carryJanuaryDeadline, januaryMatchWeeks, joinClubNow, windowSpans } from '@/lib/clubManagerCalendar';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';

beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cash-terms-94'));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function reopen(state: CareerState) {
  const loaded = loadCareer(JSON.stringify(state));
  if (!loaded) throw new Error('Extension save could not be reopened');
  return loaded;
}

function deal() {
  const base = startCareer('Brentford', 'now', undefined, undefined, undefined, undefined, {
    marketFit: true, exactSaleBalance: 1, exactTransferCosts: 1,
  });
  base.budget = 69.02;
  const target = buildMarket(base).find(p => p.name === 'António Silva')!;
  const summer = reopen(loanIn(base, target)!);
  const january = reopen(summer);
  january.week = january.calendar.findIndex(entry => entry.type === 'window') + 1;
  january.transferWindow = 'january';
  january.windowWeeksLeft = 1;
  const p = january.squad.find(man => man.name === target.name)!;
  p.apps = 5;
  const offer = loanExtensionOffer(january, p)!;
  expect(offer.quote).toBeTruthy();
  const apply = (state = january) => requestLoanExtension(state, p.id, offer.quote!);
  return { summer, january, p, offer, apply, target };
}

function job(state: CareerState, club: string) {
  const move = joinClubNow({ ...state, jobHunt: {
    open: { club, league: 'premier', tier: 1, season: state.season, week: state.week,
      matchesLeft: 0, roll: 0, status: 'accepted' },
    cooldowns: [], sentSeason: state.season, sent: 1, summerMove: null,
  } });
  expect(move?.clubName).toBe(club);
  return reopen(move!);
}

it('requires playing time, a live January quote and funds, with no charge on a refusal', () => {
  const { summer, january, p, apply, offer } = deal();
  expect(apply({ ...january, retired: { season: 1, club: january.clubName, when: 'midSeason', worldSeason: '2026-27' } })).toBeNull();
  expect(apply({ ...january, wilderness: { formerClub: january.clubName, weeksOut: 0, offers: [], seen: [] } })).toBeNull();
  expect(loanExtensionOffer(summer, p)?.reason).toMatch(/January/);
  expect(loanExtensionOffer(january, { ...p, apps: 4 })?.reason).toMatch(/five/);
  expect(loanExtensionOffer(january, { ...p, openingLoan: { endDate: '2027-06-30' } })).toBeNull();
  expect(loanExtensionOffer(january, { ...p, loanBreakFee: undefined })).toBeNull();
  for (const s of [summer, { ...january, windowWeeksLeft: 0 }, { ...january, transferWindow: null },
    { ...january, sacked: true }, { ...january, budget: offer.fee - 0.01 }, { ...january, week: january.week + 1 },
    ...[{ apps: 4 }, { age: 31 }, { loanFrom: 'Barcelona' }, { value: 18 }, { loanOptionFee: 0.1 }].map(fields =>
      ({ ...january, squad: january.squad.map(man => man === p ? { ...p, ...fields } : man) }))]) {
    const before = JSON.stringify(s);
    expect(apply(s)).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
  }
  expect(apply({ ...january, budget: offer.fee })?.budget).toBe(0);
});

it('charges the fee exactly once and keeps a single registration across two summers', () => {
  const { january, p, apply, target } = deal();
  const before = JSON.stringify(january);
  const accepted = reopen(apply()!);
  expect(JSON.stringify(january)).toBe(before);
  expect(accepted.budget).toBe(65.42);
  expect(apply(accepted)).toBeNull();
  const key = accepted.loanExtensions![0].key;
  for (const state of [accepted, reopen(startNextSeason(accepted))]) {
    expect(activeLoans(state)).toBe(1);
    expect(worldRosterOwner(state, key)).toBe(target.club);
    expect(worldRosterFor(state, target.club).filter(row => row.n === p.name)).toHaveLength(0);
    expect(worldRosterFor(state, state.clubName).filter(row => row.n === p.name)).toHaveLength(1);
    const man = state.squad.find(row => row.worldRosterKey === key)!;
    expect(man).toMatchObject({ name: p.name, age: p.age + state.season - 1, wage: p.wage, loanFrom: target.club });
    expect(loanExtensionOffer(state, man)?.agreed?.season).toBe(1);
    expect(buildMarket(state).some(row => row.name === p.name)).toBe(false);
    if (state.season === 2) {
      const returned = reopen(startNextSeason(state));
      expect(returned.squad.some(row => row.name === p.name)).toBe(false);
      expect(worldRosterFor(returned, target.club).filter(row => row.n === p.name)).toHaveLength(1);
      expect(worldRosterFor(returned, state.clubName).filter(row => row.n === p.name)).toHaveLength(0);
    }
  }
});

it('respects early return and purchase, keeps the extension fee and rejects damaged agreements', () => {
  const { apply, p, target } = deal();
  const agreed = reopen(apply()!);
  const row = agreed.loanExtensions![0];
  for (const loanExtensions of [[row, row], [{ ...row, fee: -2 }], [{ ...row, season: 2 }],
    [{ ...row, parent: 'Barcelona' }], [{ ...row, wage: 1 }]]) {
    expect(loadCareer(JSON.stringify({ ...agreed, loanExtensions }))).toBeNull();
  }
  const bought = reopen(exerciseLoanOption(agreed, p.id)!);
  expect(bought.budget).toBe(39.52);
  expect(worldRosterOwner(bought, row.key)).toBe(agreed.clubName);
  expect(exerciseLoanOption(bought, p.id)).toBeNull();
  expect(reopen(startNextSeason(bought)).squad.filter(man => man.name === p.name)).toHaveLength(1);
  const sent = reopen(breakLoan(agreed, p.id)!);
  expect(sent.budget).toBe(64.52);
  expect(breakLoan(sent, p.id)).toBeNull();
  expect(worldRosterOwner(sent, row.key)).toBe(target.club);
  expect(worldRosterFor(sent, target.club).filter(man => man.n === p.name)).toHaveLength(1);
  expect(reopen(startNextSeason(sent)).squad.some(man => man.name === p.name)).toBe(false);
});

// Reopen the same seeded deal independently at each club. One long test
// used to start four careers, take two jobs and run two summer rollovers
// in one timeout, and the last club depended on the earlier random draws.
function afterNewsExpires() {
  const { january, apply, target } = deal();
  const accepted = reopen({ ...apply()!, transferLog: [] });
  return { january, target, accepted, club: target.club };
}

it('credits the parent even after the news has expired and keeps both opening balances', () => {
  const { january, accepted, club } = afterNewsExpires();
  // Compare opening balances before joinClubNow replays match receipts
  // and wages with different squads.
  const opening = (rosterCareer: CareerState, name: string) => startCareer(name, 'now', undefined, undefined,
    { yearsOn: 0, keepLeagueOverrides: true, uclField: null, rosterCareer }).budget;
  expect(opening(accepted, club)).toBeCloseTo(opening(january, club) + 1.8, 7);
  expect(opening(accepted, january.clubName)).toBeCloseTo(opening(january, january.clubName) - 1.8, 7);
});

it('returns the player to the parent once after both summers without a recall', () => {
  const { january, target, accepted, club } = afterNewsExpires();
  const owner = job(accepted, club);
  expect(owner.squad.some(p => p.name === target.name)).toBe(false);
  const away = owner.loanedOut!.find(l => l.player.name === target.name)!;
  expect(away.club).toBe(january.clubName);
  expect(recallLoanedPlayer(owner, away.player.id)).toBeNull();
  const next = reopen(startNextSeason(owner));
  expect(next.loanedOut!.filter(l => l.player.name === target.name)).toHaveLength(1);
  expect(next.squad.some(p => p.name === target.name)).toBe(false);
  const back = reopen(startNextSeason(next));
  expect(back.squad.filter(p => p.name === target.name)).toHaveLength(1);
});

it('blocks stale market bids from a third club even after the news has expired', () => {
  const { target, accepted } = afterNewsExpires();
  const other = job(accepted, 'Arsenal');
  expect(buildMarket(other).some(p => p.name === target.name)).toBe(false);
  expect(doorRefusal(other, target, 'buy')).toMatch(/extended loan/);
  expect(buyPlayer(other, target)).toBeNull();
});

it('allows a manager to review, cancel or confirm, and removes the action after a reload', () => {
  const { january, p, offer, apply } = deal();
  const onRequest = vi.fn();
  const view = render(<LoanExtensionCard career={january} onRequest={onRequest} />);
  const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  expect(screen.getByText(/Last week to ask/)).toBeTruthy();
  press(/Request extension/);
  press(/Cancel/);
  expect(onRequest).not.toHaveBeenCalled();
  press(/Request extension/);
  press(/Confirm/);
  expect(onRequest).toHaveBeenCalledWith(p.id, offer.quote);
  view.rerender(<LoanExtensionCard career={reopen(apply()!)} onRequest={onRequest} />);
  expect(screen.getByRole('status').textContent).toContain('Extended through season 2');
  expect(screen.queryByRole('button')).toBeNull();
});

it('carries a spent deadline across a later calendar without announcing or reopening the window', () => {
  const { january } = deal();
  const closed: CareerState = { ...january, transferWindow: null, windowWeeksLeft: 0 };
  const later = { ...closed, week: january.week - 1 };
  carryJanuaryDeadline(closed, later);
  const saved = reopen(later);
  expect(januaryMatchWeeks(saved)).toBe(0);
  expect(windowSpans(saved).some(row => row.kind === 'january')).toBe(false);
  expect(nextFixture(saved)?.kind).toBe('match');
  const tick = playNextEntry(saved, { untilWeek: saved.week + 1 });
  expect(tick.kind).toBe('reached');
  expect(tick.state.transferWindow).toBeNull();
  expect(januaryMatchWeeks({ ...saved, season: saved.season + 1 })).toBe(3);
  const again = { ...later, januaryWindow: undefined };
  carryJanuaryDeadline(saved, again);
  expect(januaryMatchWeeks(again)).toBe(0);
  const live = { ...later, januaryWindow: undefined };
  carryJanuaryDeadline(january, live);
  const opened = playNextEntry(reopen(live));
  expect(opened.kind).toBe('window');
  expect(opened.state.windowWeeksLeft).toBe(1);
});

it('closes inherited offers just once and keeps the hiring club’s own receipt through reload', () => {
  const { january } = deal();
  const player = january.squad.find(p => !p.onLoan)!;
  const to: CareerState = { ...january, windowWeeksLeft: 2, deadlineHistory: 1, incomingBids: [{
    playerId: player.id, playerName: player.name, offer: 22, club: 'Arsenal', status: 'open',
  }] };
  const closed: CareerState = { ...january, clubName: 'Everton', transferWindow: null, windowWeeksLeft: 0 };
  carryJanuaryDeadline(closed, to);
  expect(to.transferWindow).toBeNull();
  expect(to.incomingBids).toEqual([]);
  const saved = reopen(to);
  expect(saved.closedWindow).toMatchObject({ club: january.clubName, window: 'january', bids: [{ playerName: player.name }] });
  const before = JSON.stringify(saved);
  carryJanuaryDeadline(closed, saved);
  expect(JSON.stringify(saved)).toBe(before);
});
