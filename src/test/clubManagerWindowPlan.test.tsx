import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { startCareer, wageBill, type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { recruitmentContext, recruitmentTarget, type RecruitmentCareer } from '@/lib/clubManagerRecruitment';
import { suggestSignings, windowCost, windowOptions } from '@/lib/clubManagerWindowPlan';
import { RecruitmentBoard } from '@/components/club-manager/RecruitmentBoard';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });
function fixture() {
  const state = startCareer('Brentford');
  const market: MarketPlayer[] = [
    { name: 'Jamie Quinn', club: 'Fulham', position: 'ST', age: 27, rating: 90, price: 18, value: 17 },
    { name: 'Eli Harper', club: 'Everton', position: 'ST', age: 25, rating: 88, price: 10, value: 10 },
    { name: 'Pat Sloan', club: 'Everton', position: 'CB', age: 25, rating: 88, price: 10, value: 10 },
    { name: 'Ali Moon', club: 'Fulham', position: 'GK', age: 27, rating: 79, price: 4, value: 4 },
  ];
  const career: RecruitmentCareer = { ...state, budget: 31, wageCap: wageBill(state) + 1000,
    squad: state.squad.slice(0, 25).map(p => ({ ...p, rating: 80 })),
    recruitment: { version: 1, ...recruitmentContext(state), targets: market.map(p => recruitmentTarget(state, p)) } };
  return { career, market };
}

describe('Transfer window planning', () => {
  it('finds a pair of upgrades over one expensive addition and respects a cash reserve', () => {
    const { career, market } = fixture();
    const before = JSON.stringify(career);
    const options = windowOptions(career, market);
    const [expensive, striker, defender, keeper] = options.candidates.map(c => c.key);
    expect(suggestSignings(options, 0)).toEqual([striker, defender]);
    const cost = windowCost(options, [striker, defender], 0);
    expect(cost.fees).toBe(20);
    expect(cost.bonuses).toBeGreaterThan(0);
    expect(cost.remaining).toBeCloseTo(11 - cost.bonuses);
    expect(cost.total).toBeGreaterThan(cost.fees + cost.bonuses);
    expect(cost.payroll).toBeGreaterThan(wageBill(career));
    expect(windowCost(options, [expensive, defender], 0).problems).toContain('Above the transfer budget.');
    expect(windowCost(options, [striker, defender], 50).problems).toContain('Uses the reserved funds.');
    expect(suggestSignings(options, 50)).toEqual([striker]);
    expect(windowCost(options, [striker, defender, keeper, expensive], 0).problems).toContain('Choose up to three targets.');
    expect(windowCost(options, [striker, striker], 0).problems).toHaveLength(1);
    expect(JSON.stringify(career)).toBe(before);
  });
  it('checks registration, wage and squad limits across the whole plan', () => {
    const { career, market } = fixture();
    const options = windowOptions(career, market);
    const keys = options.candidates.slice(1, 3).map(c => c.key);
    expect(windowCost({ ...options, size: 29 }, keys, 0).problems).toContain('Make room in the squad first.');
    expect(suggestSignings({ ...options, cap: options.bill }, 0)).toEqual([]);
    const foreign = { ...options, slots: { used: 4, home: 'Japan', limit: 5 }, candidates: options.candidates.map(c => ({
      ...c, quote: c.quote && { ...c.quote, foreign: true },
    })) };
    expect(windowCost(foreign, keys, 0).problems).toContain('Too many foreign registrations.');
    expect(suggestSignings(foreign, 0)).toHaveLength(1);
  });
  it('holds closed windows, missing targets and sellers that walked away', () => {
    const { career, market } = fixture();
    const closed = windowOptions({ ...career, transferWindow: null }, market);
    expect(suggestSignings(closed, 0)).toEqual([]);
    const cold = windowOptions({ ...career, coldNames: market.map(p => p.name) }, market.slice(1));
    expect(cold.candidates[0].quote).toBeNull();
    expect(suggestSignings(cold, 0)).toEqual([]);
  });
  it('opens the actual shortlisted player without committing a deal or mutating the save', () => {
    const { career, market } = fixture();
    const commit = vi.fn(), find = vi.fn();
    const before = JSON.stringify(career);
    vi.stubGlobal('requestAnimationFrame', () => 1);
    render(<RecruitmentBoard career={career as CareerState} market={market} onFind={find} onBack={vi.fn()} onCommit={commit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Plan a transfer window' }));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest signings' }));
    expect(screen.getByRole('checkbox', { name: 'Plan for Eli Harper' })).toBeChecked();
    expect(screen.getByText('Within the current limits')).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Keep in reserve' }), { target: { value: '50' } });
    expect(screen.getByText('Uses the reserved funds.')).toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Find in Buy' })[0]);
    expect(find).toHaveBeenCalledWith(market[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Clear plan' }));
    expect(screen.getByText('0 of 3 selected')).toBeVisible();
    expect(commit).not.toHaveBeenCalled();
    expect(JSON.stringify(career)).toBe(before);
    vi.unstubAllGlobals();
  });
});
