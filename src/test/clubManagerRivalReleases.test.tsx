import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FreeAgentPool } from '@/components/club-manager/FreeAgentPool';
import {
  buildMarket, freeAgentBlock, freeAgentTerms, groupOf, loadCareer, saveCareer, SAVE_KEY, signFreeAgent,
  startCareer, startNextSeason, worldRosterFor, type CareerState, type MarketPlayer,
} from '@/lib/clubManager';
import { changeRivalReleases, surplusPlayers } from '@/lib/clubManagerRivalReleases';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

function setup(club = 'Arsenal') {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 15));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('summer-release-check|' + club));
  return startCareer(club);
}

function reopen(career: CareerState) {
  expect(saveCareer(career)).toBe(true);
  return loadCareer()!;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
});

it('requires a deep squad, a direct replacement and senior reserves with limited sale value', () => {
  const team: MarketPlayer[] = Array.from({ length: 24 }, (_, i) => ({
    name: 'Player ' + i, club: 'A', position: i < 4 ? 'GK' : 'CM',
    rating: i === 0 ? 67 : 75, age: 31, price: 4, value: 4,
  }));
  const check = (rows: MarketPlayer[], blocked = new Set<string>()) => surplusPlayers(rows, new Set(['A']), blocked, groupOf);
  expect(check(team)).toMatchObject([{ player: team[0], ahead: 3 }]);
  expect(check(team.slice(0, 23))).toHaveLength(0);
  expect(check(team, new Set([team[0].name]))).toHaveLength(0);
  for (const change of [{ age: 20 }, { joinedThisSeason: true as const }, { value: 9 }, { position: 'LM' as const }, { rating: 74 }]) {
    expect(check([{ ...team[0], ...change }, ...team.slice(1)])).toHaveLength(0);
  }
});

it('keeps older saves off, refuses failed or stale changes and lets the manager pause future releases', () => {
  const career = reopen(setup());
  expect(career.rivalReleases).toBeUndefined();
  let current = career;
  let refuse = true;
  const onCommit = (make: (source: CareerState) => CareerState | null) => {
    const next = make(current);
    if (!next || refuse) return false;
    current = next;
    return true;
  };
  const screen = render(<FreeAgentPool career={career} onCommit={onCommit} onSignFreeAgent={() => {}} />);
  const toggle = screen.getByRole('switch', { name: 'Rival club releases' });
  fireEvent.click(toggle);
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save');
  expect(current).toBe(career);
  refuse = false;
  current = { ...career };
  fireEvent.click(toggle);
  expect(current.rivalReleases).toBeUndefined();
  current = career;
  fireEvent.click(toggle);
  expect(reopen(current).rivalReleases).toBe(true);
  screen.rerender(<FreeAgentPool career={current} onCommit={onCommit} onSignFreeAgent={() => {}} />);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(toggle);
  expect(current).toEqual(career);
  expect(changeRivalReleases({ ...career, matchRules: 'base' }, true)).toBeNull();
  expect(changeRivalReleases({ ...career, sacked: true }, true)).toBeNull();
  expect(startNextSeason(current).freeAgents?.some(f => f.rivalExit)).toBe(false);
}, 60000);

it.each(['Arsenal', 'Celtic'])('removes real depth from other clubs once and lets %s negotiate with a free agent', club => {
  const initial = setup(club);
  const source = changeRivalReleases(initial, true)!;
  const career = reopen(startNextSeason(source));
  const available = career.freeAgents!.filter(f => f.rivalExit);
  expect(available.length).toBeGreaterThan(0);
  expect(available.length).toBeLessThanOrEqual(4);
  expect(new Set(available.map(f => f.rivalExit!.club)).size).toBe(available.length);
  const market = buildMarket(career);
  for (const free of available) {
    const origin = free.rivalExit!.club;
    expect(origin).not.toBe(club);
    expect(career.leagueClubs.includes(origin)).toBe(club === 'Arsenal');
    expect(free.fromMyClub).toBeUndefined();
    expect(worldRosterOwner(career, free.worldRosterKey!)).toBeNull();
    expect(market.some(mp => mp.name === free.name)).toBe(false);
    expect(worldRosterFor(career, origin).some(p => p.n === free.name)).toBe(false);
    expect(freeAgentTerms(free, career).fee).toBeGreaterThanOrEqual(free.value!);
  }
  const paused = reopen(changeRivalReleases(career, false)!);
  expect(paused.freeAgents).toEqual(career.freeAgents);
  expect(startNextSeason(paused).freeAgents?.some(f => f.rivalExit && f.since === 3)).toBe(false);
  if (club !== 'Arsenal') return;
  const free = available.find(f => !freeAgentBlock(career, f))!;
  expect(free).toBeDefined();
  const closed = { ...career, transferWindow: null };
  const quote = freeAgentTerms(free, closed, 4);
  const sign = vi.fn();
  const screen = render(<FreeAgentPool career={closed} onSignFreeAgent={sign} initialQuery={free.name} />);
  expect(screen.getByText('Left ' + free.rivalExit!.club + ' · Season 2')).toBeVisible();
  expect(screen.queryByText(/you let him go/i)).toBeNull();
  fireEvent.change(screen.getByLabelText('Contract length for ' + free.name), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: /^Sign ·/ }));
  expect(sign).toHaveBeenCalledExactlyOnceWith(free.name, 4);
  expect(signFreeAgent({ ...closed, budget: quote.fee - 0.1 }, free.name, 4)).toBeNull();
  expect(signFreeAgent({ ...closed, wageCap: 1 }, free.name, 4)).toBeNull();
  const signed = reopen(signFreeAgent(closed, free.name, 4)!);
  expect(signed.budget).toBeCloseTo(closed.budget - quote.fee, 1);
  expect(signed.seasonSignings.at(-1)).toMatchObject({ name: free.name, fee: 0, bonus: quote.fee });
  expect(signed.squad.filter(p => p.name === free.name)).toMatchObject([{ contractYears: 4, worldRosterKey: free.worldRosterKey, wage: quote.wage }]);
  expect(worldRosterOwner(signed, free.worldRosterKey!)).toBe(club);
  expect(signed.freeAgents?.some(f => f.name === free.name)).toBe(false);
  expect(signFreeAgent(signed, free.name)).toBeNull();
  expect(worldRosterFor(signed, free.rivalExit!.club).some(p => p.n === free.name)).toBe(false);
}, 90000);
