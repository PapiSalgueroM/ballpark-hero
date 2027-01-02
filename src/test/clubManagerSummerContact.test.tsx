import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RecruitmentBoard } from '@/components/club-manager/RecruitmentBoard';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { contactClub, reviewExpiry, reviewedTerm, summerContact } from '@/lib/clubManagerSummerContact';
import { marketTerms } from '@/lib/clubManagerContractWatch';
import { addRecruitment, recruitmentOf } from '@/lib/clubManagerRecruitment';
import { buyPlayer, OPENING_CONTRACT_EDITION, loadCareer, marketForScreen, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('contract watch')); });
afterEach(() => { vi.restoreAllMocks(); });

function setup(name: string) {
  const c = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, {
    latestRosters: true, inSeasonRatings: true, worldRatingTiming: true,
    opening2026Loans: true, opening2026Transfers: true, openingContractTerms: OPENING_CONTRACT_EDITION,
  });
  const p = marketForScreen(c).find(row => row.name === name)!;
  const saved = addRecruitment(c, p)!;
  const week = entryDatesOf(c).findIndex(day => isoDate(day).startsWith('2027-01'));
  return { c: { ...saved, week }, p };
}
const first = (c: CareerState) => recruitmentOf(c)!.targets[0];
const open = (c: CareerState) => loadCareer(JSON.stringify(c))!;

it('keeps the named overseas players out of the January feed after a move, a changed identity or a different season', () => {
  const { c, p } = setup('Manuel Neuer');
  const reports = [...marketTerms(c, marketForScreen(c))].filter(([, t]) => t.source === 'report');
  expect(reports.map(([row]) => row.name).sort()).toEqual(['Harry Kane', 'Konrad Laimer', 'Manuel Neuer']);
  expect(reports.every(([, t]) => t.exactEnd === '2027-06-30')).toBe(true);
  for (const change of [{ club: 'Arsenal' }, { position: 'RB' as const }, { age: 39 }, { joinedThisSeason: true as const },
    { generated: true as const }, { worldRosterKey: 'Other player' }]) {
    expect(marketTerms(c, [{ ...p, ...change }]).size).toBe(0);
  }
  expect(marketTerms(c, [p, { ...p }]).size).toBe(0);
  for (const patch of [{ week: 0 }, { season: 2 }, { openingContractTerms: undefined }, { goneNames: [p.name] }]) {
    expect(marketTerms({ ...c, ...patch }, [p]).size).toBe(0);
  }
});

it('requires permission before notice, saves a refusal and rejects year-only or closed requests', () => {
  const { c } = setup('Harry Kane');
  expect(contactClub(c, first(c), 'notify')).toBeNull();
  const refused = open(contactClub(c, first(c), 'ask')!);
  expect(first(refused).contact?.response).toBe('refused');
  expect(contactClub(refused, first(refused), 'notify')).toBeNull();
  expect(contactClub(refused, first(refused), 'ask')).toBeNull();
  const { c: domestic } = setup('Virgil van Dijk');
  expect(contactClub(domestic, first(domestic), 'ask')).toBeNull();
  expect(contactClub({ ...c, week: 0 }, first(c), 'ask')).toBeNull();
  expect(contactClub({ ...c, sacked: true }, first(c), 'ask')).toBeNull();
});

it('ties the two written steps to the same club, target and deadline without spending or registering early', () => {
  const { c, p } = setup('Konrad Laimer');
  const request = open(contactClub(c, first(c), 'ask')!);
  expect(first(request).contact?.response).toBe('permission');
  expect(first(c).contact).toBeUndefined();
  expect(contactClub(request, first(c), 'notify')).toBeNull();
  expect(contactClub({ ...request, clubName: 'Liverpool' }, first(request), 'notify')).toBeNull();
  const notified = open(contactClub(request, first(request), 'notify')!);
  const term = marketTerms(c, [p]).get(p)!;
  expect(summerContact(notified, first(notified), p, term)?.step).toBe('notified');
  expect(contactClub(notified, first(notified), 'notify')).toBeNull();
  expect(notified.budget).toBe(request.budget);
  expect(notified.squad).toEqual(request.squad);
  expect(notified.summerOffer).toBeUndefined();
  const entry = first(request);
  for (const change of [{ expires: '2027-06-29' }, { asked: c.week + 1 }, { playerKey: 'other' }, { buyer: 'Other' }]) {
    const stale = { ...entry, contact: { ...entry.contact!, ...change } };
    expect(summerContact(request, stale, p, term)).toBeUndefined();
  }
});

it('shows a failed save and keeps personal terms locked until both written steps succeed', () => {
  const { c } = setup('Konrad Laimer');
  const view = render(<RecruitmentBoard career={c} market={marketForScreen(c)}
    onCommit={() => false} onBack={vi.fn()} onFind={vi.fn()} />);
  fireEvent.click(screen.getByText('Ask for written permission'));
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save');
  expect(screen.queryByText(/his agent wants/)).toBeNull();
  expect(first(c).contact).toBeUndefined();
  view.unmount();
});

it('keeps the opening contract unchanged and requires a new check before a domestic approach', () => {
  const { c } = setup('Virgil van Dijk');
  const before = JSON.stringify(c);
  expect(contactClub(c, first(c), 'ask')).toBeNull();
  const saved = open(reviewExpiry(c, first(c))!);
  expect(JSON.stringify(c)).toBe(before);
  expect(first(saved).expiryReview).toMatchObject({ buyer: 'Arsenal', week: c.week, expires: '2027-06-30' });
  expect(first(saved).contact).toBeUndefined();
  expect(reviewExpiry(saved, first(saved))).toBeNull();
  expect(contactClub(saved, first(saved), 'notify')).toBeNull();
  const market = marketForScreen(saved);
  const p = market.find(candidate => candidate.name === 'Virgil van Dijk')!;
  const raw = marketTerms(saved, market).get(p)!;
  expect(raw).toMatchObject({ source: 'opening', endYear: 2027, exactEnd: undefined, reportEnd: '2027-06-30' });
  expect(reviewedTerm(saved, first(saved), p, raw).exactEnd).toBe('2027-06-30');
  const requested = open(contactClub(saved, first(saved), 'ask')!);
  expect(first(requested).contact?.response).toBe('permission');
  const premature = { ...first(requested), contact: { ...first(requested).contact!, asked: c.week - 1 } };
  expect(summerContact(requested, premature, p, raw)).toBeUndefined();
  expect(contactClub(requested, first(requested), 'ask')).toBeNull();
  const notified = open(contactClub(requested, first(requested), 'notify')!);
  expect(summerContact(notified, first(notified), p, raw)?.step).toBe('notified');
  expect(contactClub(notified, first(notified), 'notify')).toBeNull();
  expect(notified.budget).toBe(c.budget);
  expect(notified.squad).toEqual(open(c).squad);
  expect(notified.summerOffer).toBeUndefined();
  expect(marketTerms(notified, [p]).get(p)?.exactEnd).toBeUndefined();
  const renewed = open(startNextSeason(notified));
  expect(contactClub(renewed, first(renewed), 'ask')).toBeNull();
  const updated = marketForScreen(renewed);
  const same = updated.find(row => row.worldRosterKey === p.worldRosterKey)!;
  expect(same.name).toBe(p.name);
  const renewal = marketTerms(renewed, updated).get(same)!;
  expect(renewal.source).toBe('save');
  expect(renewal.endYear).toBeGreaterThan(2027);
  expect(renewal.reportEnd).toBeUndefined();
  expect(summerContact(renewed, first(renewed), same, renewal)).toBeUndefined();
});

it('blocks changes to the registration, options, loans, reviewer, time and seller after a domestic check', () => {
  const { c } = setup('Virgil van Dijk');
  const reviewed = open(reviewExpiry(c, first(c))!);
  const saved = first(reviewed);
  const p = marketForScreen(reviewed).find(row => row.name === saved.name)!;
  const term = marketTerms(reviewed, [p]).get(p)!;
  for (const change of [{ buyer: 'Tottenham' }, { playerKey: 'other' }, { week: 0 }, { week: c.week + 1 }, { expires: '2027-07-01' }]) {
    const target = { ...saved, expiryReview: { ...saved.expiryReview!, ...change } };
    expect(summerContact(reviewed, target, p, term)).toBeUndefined();
  }
  for (const change of [{ club: 'Everton' }, { age: 34 }, { position: 'ST' as const }, { joinedThisSeason: true as const }, { generated: true as const }]) {
    const other = { ...p, ...change };
    expect(marketTerms(reviewed, [other]).get(other)?.reportEnd).toBeUndefined();
  }
  expect(marketTerms(reviewed, [p, { ...p, worldRosterKey: undefined }]).get(p)?.reportEnd).toBeUndefined();
  const roster = worldRosterView(reviewed)!;
  const row = roster.records.find(r => r.key === p.worldRosterKey)!;
  for (const patch of [
    { owner: 'Chelsea' },
    { player: { ...row.player, contractYears: 2 } },
    { player: { ...row.player, onLoan: true } },
    { player: { ...row.player, openingContract: { ...row.player.openingContract, reportedOptionYears: 1 } } },
  ]) {
    const altered = { ...reviewed, worldRoster: { ...roster, records: roster.records.map(r => r === row ? { ...row, ...patch } : r) } } as CareerState;
    expect(marketTerms(altered, [p]).get(p)?.reportEnd).toBeUndefined();
    expect(contactClub(altered, saved, 'ask')).toBeNull();
  }
  for (const patch of [{ week: 0 }, { season: 2 }, { openingContractTerms: undefined }, { goneNames: [p.name] }, { sacked: true }]) {
    expect(reviewExpiry({ ...c, ...patch }, first(c))).toBeNull();
    expect(contactClub({ ...reviewed, ...patch }, saved, 'ask')).toBeNull();
  }
});

it('does not display a date or contact on a failed report save', () => {
  const { c } = setup('Virgil van Dijk');
  const view = render(<RecruitmentBoard career={c} market={marketForScreen(c)}
    onCommit={() => false} onBack={vi.fn()} onFind={vi.fn()} />);
  fireEvent.click(screen.getByText('Check contract report'));
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save');
  expect(screen.queryByText('Ask for written permission')).toBeNull();
  expect(screen.queryByText(/30 June 2027/)).toBeNull();
  expect(first(c).expiryReview).toBeUndefined();
  view.unmount();
});

it('puts the talks on hold if Liverpool renew before notice or before an estimate is reopened', () => {
  const { c } = setup('Virgil van Dijk');
  const reviewed = open(reviewExpiry(c, first(c))!);
  const approved = open(contactClub(reviewed, first(reviewed), 'ask')!);
  const notified = open(contactClub(approved, first(approved), 'notify')!);
  for (const prior of [approved, notified]) {
    const roster = worldRosterView(prior)!;
    const key = first(prior).worldRosterKey!;
    // Simulate a January renewal against the current owner. It replaces the opening deal.
    const records = roster.records.map(row => row.key === key
      ? { ...row, player: { ...row.player, openingContract: undefined, contractYears: 3 } } : row);
    const renewed = open({ ...prior, worldRoster: { ...roster, records } } as CareerState);
    const market = marketForScreen(renewed);
    const p = market.find(player => player.worldRosterKey === key)!;
    const term = marketTerms(renewed, market).get(p)!;
    expect(term).toEqual({ source: 'save', endYear: 2029 });
    expect(summerContact(renewed, first(renewed), p, term)).toBeUndefined();
    expect(contactClub(renewed, first(renewed), 'notify')).toBeNull();
    expect(contactClub(renewed, first(renewed), 'ask')).toBeNull();
    const view = render(<RecruitmentBoard career={renewed} market={market}
      onCommit={vi.fn()} onBack={vi.fn()} onFind={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Contract watch' })).toHaveTextContent('Summer 2029');
    expect(screen.getByText(/earlier talks are on hold/)).toBeVisible();
    expect(screen.queryByText(/For July|Permission granted|30 June 2027|Send written notice/)).toBeNull();
    expect(renewed.budget).toBe(prior.budget);
    expect(renewed.summerOffer).toBeUndefined();
    view.unmount();
  }
});

it('keeps an unresolved Manchester United option separate from a firm expiry or an exercised extension', () => {
  const { c } = setup('Harry Maguire');
  const market = marketForScreen(c);
  const p = market.find(m => m.name === 'Harry Maguire')!;
  const bruno = market.find(m => m.name === 'Bruno Fernandes')!;
  const terms = marketTerms(c, market);
  expect(terms.get(p)).toMatchObject({ source: 'option', option: 1, endYear: 2027 });
  expect(terms.get(bruno)?.endYear).not.toBe(2027);
  expect(terms.get(p)?.exactEnd).toBeUndefined();
  expect(reviewExpiry(c, first(c))).toBeNull();
  for (const action of ['ask', 'notify'] as const) expect(contactClub(c, first(c), action)).toBeNull();
  for (const change of [{ club: 'Arsenal' }, { age: 32 }, { position: 'RB' as const },
    { joinedThisSeason: true as const }, { generated: true as const }, { worldRosterKey: 'relisted' }]) {
    expect(marketTerms(c, [{ ...p, ...change }]).size).toBe(0);
  }
  expect(marketTerms(c, [p, { ...p }]).size).toBe(0);
  for (const change of [{ week: 0 }, { season: 2 }, { goneNames: [p.name] }, { openingContractTerms: undefined }]) {
    expect(marketTerms({ ...c, ...change }, [p]).size).toBe(0);
  }
  const saved = open(c);
  const view = render(<RecruitmentBoard career={saved} market={marketForScreen(saved)}
    onCommit={vi.fn()} onBack={vi.fn()} onFind={vi.fn()} />);
  const report = screen.getByRole('region', { name: 'Contract watch' });
  expect(report).toHaveTextContent('One-year option');
  expect(report).toHaveTextContent('summer 2028');
  expect(report).not.toHaveTextContent('Final year');
  expect(screen.queryByText(/Ask for written permission|Send written notice|For July|Check contract report/)).toBeNull();
  view.unmount();
});

it.each([false, true])('withdraws permission after the only other keeper signs, with notice %s', notified => {
  const { c } = setup('Manuel Neuer');
  const requested = open(contactClub(c, first(c), 'ask')!);
  expect(first(requested).contact?.response).toBe('permission');
  const prior = notified ? open(contactClub(requested, first(requested), 'notify')!) : requested;
  const other = marketForScreen(prior).find(m => m.name === 'Jonas Urbig')!;
  const before = JSON.stringify(prior);
  const signed = open(buyPlayer(prior, other)!);
  expect(JSON.stringify(prior)).toBe(before);
  expect(signed.squad.some(p => p.name === other.name)).toBe(true);
  const snapshot = JSON.stringify(signed);
  const market = marketForScreen(signed);
  const p = market.find(m => m.name === 'Manuel Neuer')!;
  const state = summerContact(signed, first(signed), p, marketTerms(signed, market).get(p)!);
  expect(state?.step).toBe('withdrawn');
  expect(first(signed).contact?.notified).toBe(notified ? c.week : undefined);
  expect(contactClub(signed, first(signed), 'notify')).toBeNull();
  expect(contactClub(signed, first(signed), 'ask')).toBeNull();
  const view = render(<RecruitmentBoard career={signed} market={market}
    onCommit={vi.fn()} onBack={vi.fn()} onFind={vi.fn()} />);
  expect(screen.getByRole('region', { name: 'Contract watch' })).toHaveTextContent('withdrew permission');
  expect(screen.queryByText(/For July|Permission granted|Send written notice|Ask for written permission/)).toBeNull();
  expect(screen.getByRole('region', { name: 'Contract watch' }).textContent?.includes('Your earlier notice')).toBe(notified);
  expect(signed.summerOffer).toBeUndefined();
  expect(JSON.stringify(signed)).toBe(snapshot);
  view.unmount();
});

it('keeps permission while one of two original alternatives remains and blocks a stale notice when both leave', () => {
  const { c } = setup('Konrad Laimer');
  const approved = open(contactClub(c, first(c), 'ask')!);
  const one = open(buyPlayer(approved, marketForScreen(approved).find(p => p.name === 'Josip Stanisic')!)!);
  const wanted = first(one);
  const market = marketForScreen(one);
  const p = market.find(m => m.name === wanted.name)!;
  const term = marketTerms(one, market).get(p)!;
  const last = market.find(m => m.name === 'Sacha Boey')!;
  expect(summerContact(one, wanted, p, term)).toMatchObject({ step: 'notify', remaining: 1 });
  expect(summerContact(one, wanted, p, term, [p, { ...last, rating: 60 }])?.step).toBe('notify');
  const replacement = { ...last, name: 'Another player' };
  expect(summerContact(one, wanted, p, term, [p, replacement])?.step).toBe('withdrawn');
  expect(summerContact(one, wanted, p, term, [p, { ...last, age: last.age - 2 }])?.step).toBe('withdrawn');
  const allowed = open(contactClub(one, wanted, 'notify')!);
  expect(first(allowed).contact!.cover).toEqual(first(approved).contact!.cover);
  const gone = open(buyPlayer(one, last)!);
  expect(contactClub(gone, wanted, 'notify')).toBeNull();
  expect(contactClub(gone, first(gone), 'notify')).toBeNull();
  expect(summerContact(gone, first(gone), p, term)?.step).toBe('withdrawn');
  expect(summerContact(one, wanted, p, term)?.step).toBe('notify');
});

it('rechecks existing permissions without a cover list, keeps reads pure and rejects corrupt new lists', () => {
  const { c } = setup('Manuel Neuer');
  const approved = open(contactClub(c, first(c), 'ask')!);
  delete first(approved).contact!.cover;
  const legacy = open(approved);
  const original = JSON.stringify(legacy);
  const market = marketForScreen(legacy);
  const target = first(legacy);
  const p = market.find(m => m.name === target.name)!;
  const term = marketTerms(legacy, market).get(p)!;
  expect(summerContact(legacy, target, p, term)?.step).toBe('notify');
  const next = open(contactClub(legacy, target, 'notify')!);
  expect(first(next).contact!.cover).toHaveLength(1);
  const changed = open(buyPlayer(legacy, market.find(m => m.name === 'Jonas Urbig')!)!);
  expect(contactClub(changed, first(changed), 'notify')).toBeNull();
  expect(JSON.stringify(legacy)).toBe(original);
  for (const cover of [[], [''], ['same', 'same'], [null], 'abc', null]) {
    const malformed = open(legacy);
    Object.assign(first(malformed).contact!, { cover });
    expect(contactClub(malformed, first(malformed), 'notify')).toBeNull();
  }
});

it('only suggests a transfer bid for an option while the buying window is open', () => {
  const { c } = setup('Harry Maguire');
  const renderList = (career: CareerState) => <RecruitmentBoard career={career} market={marketForScreen(career)}
    onCommit={vi.fn()} onBack={vi.fn()} onFind={vi.fn()} />;
  const view = render(renderList({ ...c, transferWindow: 'january' }));
  expect(screen.getByText(/ordinary transfer bid/)).toBeVisible();
  const week = entryDatesOf(c).findIndex(date => isoDate(date).startsWith('2027-03'));
  expect(week).toBeGreaterThan(c.week);
  view.rerender(renderList({ ...c, week, transferWindow: null }));
  const report = screen.getByRole('region', { name: 'Contract watch' });
  expect(report).toHaveTextContent('One-year option');
  expect(report).not.toHaveTextContent(/still bid|ordinary transfer bid|try a transfer bid|Ask for written permission/);
  view.unmount();
});
