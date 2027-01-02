import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BoardFunding } from '@/components/club-manager/BoardFunding';
import {
  buyWageRoom, freeAgentBlock, freeAgentTerms, loadCareer, playNextEntry, saveCareer,
  SAVE_KEY, startCareer, startNextSeason, wageBill, wageCapOf, type CareerState,
} from '@/lib/clubManager';
import { retireCareer } from '@/lib/clubManagerRetire';
import { fundingReceipt } from '@/lib/clubManagerFundingReceipt';
import { fundingBrief, requestFunding } from '@/lib/clubManagerFunding';
import { projectFinances } from '@/lib/clubManagerFinances';
import { saveFence } from '@/lib/saveFence';

describe('Board funding', () => {
  let base: CareerState;
  beforeAll(() => { base = { ...startCareer('Arsenal'), boardConfidence: 100, budget: 2 }; }, 30000);
  afterEach(() => { cleanup(); vi.restoreAllMocks(); saveFence.release(SAVE_KEY); localStorage.clear(); });

  it('pays the quote once and remembers the decision through the calendar and a real save', () => {
    const q = fundingBrief(base)!;
    expect(q.form).toBeNull();
    expect(q.options[0].chance).toBe(100);
    const next = requestFunding(base, 'transfers', false)!;
    expect(next.budget).toBe(q.options[0].balance);
    expect(next.boardConfidence).toBe(98);
    expect(wageCapOf(next)).toBe(wageCapOf(base));
    expect(fundingReceipt(base)).toBeNull();
    expect(projectFinances(next).income).toEqual(projectFinances(base).income);
    const progressed = playNextEntry(next, { skipHalftime: true }).state;
    expect(saveCareer(progressed)).toBe(true);
    const restored = loadCareer()!;
    expect(fundingReceipt(restored)).toEqual(fundingReceipt(next));
    expect(requestFunding(restored, 'wages', false)).toBeNull();
    expect(requestFunding(restored, 'transfers', true)).toBeNull();
    expect(fundingBrief(startNextSeason(restored))).not.toBeNull();
  }, 30000);

  it('lifts a real wage block without spending money or inflating the next base cap', () => {
    const club = { ...base, budget: 15 };
    const player = club.freeAgents!.find(p => freeAgentBlock(club, p) === null)!;
    const c = { ...club, wageCap: wageBill(club) + freeAgentTerms(player, club).wage - 1 };
    expect(freeAgentBlock(c, player)).toBe('overCap');
    const grant = requestFunding(c, 'wages', false)!;
    expect(fundingReceipt(grant)?.approved).toBe(true);
    expect(wageCapOf(grant)).toBe(fundingBrief(c)!.options[2].balance);
    expect(grant.budget).toBe(c.budget);
    expect(freeAgentBlock(grant, player)).toBeNull();
    expect(wageCapOf(buyWageRoom(grant)!)).toBe(wageCapOf(grant) + 10);
    expect(projectFinances(grant).spend).toEqual(projectFinances(c).spend);
    expect(saveCareer(grant)).toBe(true);
    expect(wageCapOf(loadCareer()!)).toBe(wageCapOf(grant));
    const next = startNextSeason(grant);
    expect(fundingReceipt(next)).toBeNull();
    expect(wageCapOf(next)).toBe(next.wageCap);
    expect(grant.wageCap).toBe(c.wageCap);
  }, 30000);

  it('uses need and results, never the order of the opening table or the match random stream', () => {
    const c = { ...base, boardConfidence: 60, budget: 400 };
    const preview = fundingBrief(c)!;
    expect(preview.options[0].chance).toBeLessThan(fundingBrief({ ...c, budget: 0 })!.options[0].chance);
    const rival = { ...c, table: c.table.map(r => r.club === c.clubName ? { ...r, l: 5, pts: 0 } : { ...r, w: 5, pts: 15 }) };
    expect(fundingBrief(rival)!.options[0].chance).toBeLessThan(preview.options[0].chance);
    const draws = vi.spyOn(Math, 'random');
    const declined = Array.from({ length: 20 }, (_, i) => ({ ...c, season: i + 1 }))
      .find(s => !fundingReceipt(requestFunding(s, 'transfers', true)!)!.approved)!;
    const next = requestFunding(declined, 'transfers', true)!;
    expect(next).toMatchObject({ boardConfidence: 55, budget: c.budget });
    expect(requestFunding(declined, 'transfers', true)).toEqual(next);
    expect(fundingBrief(next)).toBeNull();
    expect(draws).not.toHaveBeenCalled();
  });

  it('rejects inactive or damaged state and never spends the last point of confidence', () => {
    const retired = retireCareer(base);
    expect(retired?.retired?.club).toBe(base.clubName);
    expect(requestFunding(retired!, 'transfers', false)).toBeNull();
    for (const patch of [{ sacked: true }, { budget: NaN }, { boardConfidence: 2 }, { week: base.calendar.length }]) {
      expect(requestFunding({ ...base, ...patch }, 'transfers', false)).toBeNull();
    }
    const broken = { ...base, table: base.table.map(r => ({ ...r, funding: { amount: Infinity } })) } as CareerState;
    expect(fundingReceipt(broken)).toBeNull();
    expect(wageCapOf(broken)).toBe(wageCapOf(base));
    expect(requestFunding(broken, 'wages', false)).toBeNull();
  });

  it('allows cancellation, refuses stale approvals and shows a failed write before retrying', () => {
    let current = { ...base };
    const commit = vi.fn((make: (c: CareerState) => CareerState | null) => {
      const result = make(current);
      if (!result) return false;
      current = result;
      return true;
    });
    const ui = render(<BoardFunding career={base} commit={commit} />);
    fireEvent.click(screen.getByText('Ask the board for support'));
    const choose = () => fireEvent.click(screen.getAllByRole('button', { name: /Transfer budget/ })[0]);
    choose();
    fireEvent.click(screen.getByText('Cancel'));
    expect(commit).not.toHaveBeenCalled();
    choose();
    fireEvent.click(screen.getByText('Submit request'));
    expect(screen.getByRole('alert')).toBeTruthy();
    current = base;
    fireEvent.click(screen.getByText('Submit request'));
    ui.rerender(<BoardFunding career={current} commit={commit} />);
    expect(screen.getByRole('status').textContent).toContain('Request approved');
    expect(screen.queryByText('Submit request')).toBeNull();
  });
});
