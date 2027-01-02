import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RecruitmentBoard } from '@/components/club-manager/RecruitmentBoard';
import { marketTerms, releasedTarget, termLabel, timingCheck, withinSixMonths } from '@/lib/clubManagerContractWatch';
import { addRecruitment, recruitmentOf, recruitmentTarget, resolveRecruitmentTarget } from '@/lib/clubManagerRecruitment';
import { OPENING_CONTRACT_EDITION, buyPlayer, loadCareer, marketForScreen, releasePlayer, startCareer, startNextSeason,
  type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('contract watch'));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

const start = () => startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, {
  latestRosters: true, inSeasonRatings: true, worldRatingTiming: true,
  opening2026Loans: true, opening2026Transfers: true, openingContractTerms: OPENING_CONTRACT_EDITION,
});
const from = (c: CareerState) => marketForScreen(c).find(p => p.name === 'Virgil van Dijk')!;
const reopen = (c: CareerState) => loadCareer(JSON.stringify(c))!;

it('checks six calendar months from the effective date without rounding to 180 days or guessing a missing day', () => {
  expect(withinSixMonths('2027-01-01', '2027-07-01')).toBe(true);
  expect(withinSixMonths('2027-01-01', '2027-07-02')).toBe(false);
  expect(withinSixMonths('2027-03-31', '2027-09-30')).toBe(true);
  expect(withinSixMonths('2027-03-31', '2027-10-01')).toBe(false);
  expect(withinSixMonths('2027-08-31', '2028-02-29')).toBe(true);
  for (const expiry of ['2027', '2027-06', '2027-02-29', '2027-13-01', '2027-01-00', '2026-12-31']) {
    expect(withinSixMonths('2027-01-01', expiry)).toBeUndefined();
  }
  expect(withinSixMonths('2026-12-31', '2027-06-30')).toBeUndefined();
});

it('requires the current owner, player, registration year and saved edition, and ignores loan and legacy lookalikes', () => {
  const c = start(), market = marketForScreen(c), player = from(c);
  const known = marketTerms(c, market);
  expect(known.get(player)).toMatchObject({ source: 'opening', endYear: 2027 });
  expect([...known.values()].filter(t => t.endYear === 2027)).toHaveLength(1);
  expect([...known.keys()].some(p => p.name === 'Ronald Araujo')).toBe(false);
  expect(timingCheck(c, known.get(player)!)).toBeUndefined();
  for (const patch of [{ name: 'Other' }, { age: 34 }, { club: 'Everton' }, { worldRosterKey: undefined }]) {
    expect(marketTerms(c, [{ ...player, ...patch }]).size).toBe(0);
  }
  expect(marketTerms(c, [player, { ...player }]).size).toBe(0);
  expect(marketTerms({ ...c, openingContractTerms: undefined }, [player]).size).toBe(0);
  expect(marketTerms({ ...c, season: 2 }, [player]).size).toBe(0);
  const legacy = startCareer('Arsenal');
  expect(marketTerms(legacy, [player]).size).toBe(0);
});

it('keeps expiry uncertainty after reload and replaces a monitored opening deal on renewal without another write', () => {
  const first = start();
  const c = reopen(addRecruitment(first, from(first))!);
  const dates = entryDatesOf(c);
  const week = dates.findIndex(day => isoDate(day).startsWith('2027-01'));
  expect(week).toBeGreaterThan(0);
  const jan = { ...c, week };
  const before = JSON.stringify(jan);
  const commit = vi.fn();
  const props = { onBack: vi.fn(), onCommit: commit, onFind: vi.fn() };
  const view = render(<RecruitmentBoard career={jan} market={marketForScreen(jan)} {...props} />);
  expect(screen.getByRole('region', { name: 'Contract watch' })).toHaveTextContent('Opening deal · Summer 2027 · Final year');
  expect(screen.getByText(/exact end date/)).toBeTruthy();
  expect(timingCheck(jan, { endYear: 2027, source: 'save', option: 1 })).toContain('option');
  expect(timingCheck(jan, { endYear: 2027, source: 'save', exactEnd: '2027-06-30' })).toContain('permission');
  expect(timingCheck(jan, { endYear: 2028, source: 'save' })).toContain('too early');
  expect(JSON.stringify(jan)).toBe(before);
  const next = reopen(startNextSeason(c));
  const target = recruitmentOf(next)!.targets[0];
  const rows = marketForScreen(next);
  const renewed = resolveRecruitmentTarget(next, target, rows)!;
  const term = marketTerms(next, rows).get(renewed)!;
  expect(renewed.worldRosterKey).toBe(from(c).worldRosterKey);
  expect(termLabel(term)).toBe('Deal in this save · Summer 2029');
  view.rerender(<RecruitmentBoard career={next} market={rows} {...props} />);
  expect(screen.queryByText(/Opening deal · Summer 2027/)).toBeNull();
  expect(screen.getByText(/Deal in this save · Summer 2029/)).toBeTruthy();
  expect(commit).not.toHaveBeenCalled();
});

it('follows the same player from purchase to release and refuses another player with the same name', () => {
  const c = { ...start(), budget: 500, wageCap: 50000 };
  const player = marketForScreen(c).find(p => p.name === 'Cody Gakpo')!;
  const saved = addRecruitment(c, player)!;
  const watched = recruitmentTarget(saved, player);
  expect(releasedTarget(saved, watched)).toBeUndefined();
  const paid = buyPlayer(saved, player)!;
  const owned = paid.squad.find(p => p.worldRosterKey === watched.worldRosterKey)!;
  expect(owned.name).toBe(player.name);
  expect(releasedTarget(paid, watched)).toBeUndefined();
  const released = reopen(releasePlayer(paid, owned.id)!);
  const agent = releasedTarget(released, watched)!;
  expect(agent.name).toBe(player.name);
  expect(releasedTarget(released, { ...watched, cohort: watched.cohort + 1 })).toBeUndefined();
  expect(releasedTarget(released, { ...watched, worldRosterKey: undefined })).toBeUndefined();
  const clash = { ...released, freeAgents: [...released.freeAgents!, { ...agent, worldRosterKey: 'other' }] };
  expect(releasedTarget(clash, watched)).toBeUndefined();
  const onFree = vi.fn(), onCommit = vi.fn();
  render(<RecruitmentBoard career={released} market={marketForScreen(released)} onBack={vi.fn()}
    onFind={vi.fn()} onFree={onFree} onCommit={onCommit} />);
  fireEvent.click(screen.getByRole('button', { name: 'View free agent' }));
  expect(onFree).toHaveBeenCalledWith(player.name);
  expect(onCommit).not.toHaveBeenCalled();
});
