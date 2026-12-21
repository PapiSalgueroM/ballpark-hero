import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FinancialHearing } from '@/components/club-manager/FinancialHearing';
import { LeagueTableCard } from '@/components/club-manager/LeagueTableCard';
import { hearingOptions, resolveHearing } from '@/lib/clubManagerHearing';
import { closeLedger, projectFinances } from '@/lib/clubManagerFinances';
import {
  loadCareer, seasonFate, seasonScoreLeaguePoints, sortedLeagueTable, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';

describe('optional financial hearings', () => {
  let state: CareerState;
  beforeAll(() => {
    const c = startCareer('Everton');
    let place = 0;
    state = { ...c, season: 6, budget: 25, table: c.table.map(r => {
      const pts = r.club === c.clubName ? 30 : place++ < c.table.length - 4 ? 45 : 27;
      return { ...r, w: pts / 3, pts };
    }) };
  }, 30000);
  afterEach(cleanup);

  it('moves a safe club into the relegation places without changing the games it won', () => {
    const preview = hearingOptions(state)!;
    expect(preview.rank).toBe(17);
    expect(seasonFate(state)).not.toBe('down');
    const next = resolveHearing(state, 'restructure')!;
    const mine = sortedLeagueTable(next).find(r => r.club === state.clubName)!;
    expect(mine).toMatchObject({ pts: 21, w: 10, financialRuling: { deduction: 9, newRank: 20 } });
    expect(seasonFate(next)).toBe('down');
    expect(seasonScoreLeaguePoints(next, mine)).toBe(30);
    expect(next.budget).toBe(25);
    expect(hearingOptions(state)).toEqual(preview);
    render(<LeagueTableCard rows={sortedLeagueTable(next)} myClub={next.clubName} />);
    expect(screen.getByText(/lost 9 points/)).toBeVisible();
  });

  it.each(['settle', 'defend'] as const)('settles %s once in the table and both sets of books', response => {
    const option = hearingOptions(state)!.options.find(o => o.response === response)!;
    const current = resolveHearing(state, response)!;
    const saved = loadCareer(JSON.stringify(trimCareer(current)))!;
    const row = saved.table.find(r => r.club === state.clubName)!;
    expect(option.outcomes.map(o => o.total)).toContain(row.pts);
    expect(saved.budget).toBe(option.remaining);
    expect(projectFinances(saved).spendActual - projectFinances(state).spendActual).toBeCloseTo(option.fee);
    expect(closeLedger(saved).spend - closeLedger(state).spend).toBeCloseTo(option.fee);
    expect(resolveHearing(saved, 'restructure')).toBeNull();
    expect(resolveHearing(state, response)!.table).toEqual(saved.table);
  });

  it('rejects unaffordable responses, live games and finished leagues', () => {
    expect(resolveHearing({ ...state, budget: 0 }, 'settle')).toBeNull();
    expect(resolveHearing({ ...state, week: state.calendar.length }, 'defend')).toBeNull();
    expect(hearingOptions({ ...state, live: {} as CareerState['live'] })).toBeNull();
    expect(resolveHearing(state, 'free' as never)).toBeNull();
  });

  it('keeps preview and cancelled decisions free, rejects stale actions and shows failed saves', () => {
    const commit = vi.fn((make: (c: CareerState) => CareerState | null) => {
      expect(make({ ...state })).toBeNull();
      return false;
    });
    render(<FinancialHearing career={state} commit={commit} />);
    fireEvent.click(screen.getByText('Preview a financial crisis'));
    fireEvent.click(screen.getByText(/Agree a settlement/));
    fireEvent.click(screen.getByText('Cancel'));
    expect(commit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(/Contest the charge/));
    fireEvent.click(screen.getByText(/Confirm/));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be saved/);
  });
});
