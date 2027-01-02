import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ClubWageReview } from '@/components/soccer-career/ClubWageReview';
import { clubWageReview, requestClubRaise } from '@/lib/soccerClubWageReview';
import { acceptOffer, FALLBACK_CLUBS, repairCareer, signExtension, type CareerState } from '@/lib/soccerCareerEngine';
import { chooseLoyalty, loyaltyUncutWage, readLoyalty } from '@/lib/soccerCareerLoyalty';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { setCurrency } from '@/lib/soccerCurrency';

function saved(): CareerState {
  const packet = JSON.parse(readFileSync('scripts/data/careerLeagueWorldSaves1100.json', 'utf8'));
  const career: CareerState = packet.saves.find((item: { id: string }) => item.id === 'ere').state;
  return { ...career, currentClubTier: 2, weeklyWage: 10000, overall: 85 };
}
function reload(state: CareerState): CareerState {
  const parsed = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  expect(isSoccerCareerSave(parsed)).toBe(true);
  return repairCareer(parsed as CareerState);
}

afterEach(() => { vi.restoreAllMocks(); cleanup(); setCurrency('EUR'); });

describe('requesting a raise at the current club', () => {
  it('quotes the existing club band without drawing, then raises future pay once with no advance payment', () => {
    const career = saved();
    const draw = vi.spyOn(Math, 'random');
    expect(clubWageReview(career)).toMatchObject({ kind: 'request', standard: 70000, ambitious: 95000 });
    const next = requestClubRaise(career, 'ambitious');
    expect(draw).not.toHaveBeenCalled();
    expect(next).toMatchObject({ weeklyWage: 95000, netWorth: career.netWorth, totalEarnings: career.totalEarnings,
      currentClub: career.currentClub, phase: 'playing', contractYearsLeft: career.contractYearsLeft });
    expect(career.weeklyWage).toBe(10000);
    const restored = reload(next);
    expect(clubWageReview(restored)).toMatchObject({ kind: 'reply', review: { response: 'accepted' } });
    expect(requestClubRaise(restored, 'standard')).toBe(restored);
    expect(restored.weeklyWage).toBe(95000);
    const last = restored.seasons[restored.seasons.length - 1];
    restored.seasons.push({ ...last, year: last.year + 1, rating: 8.2 });
    expect(requestClubRaise(restored, 'standard').weeklyWage).toBe(104500);
  });

  it.each([[8, 8.1, 'minutes'], [25, 6.5, 'form'], [18, 7.8, 'budget']] as const)(
    'records a refusal for %i apps and %f form and prevents an immediate retry', (apps, rating, response) => {
      const career = saved();
      Object.assign(career.seasons[career.seasons.length - 1], { rating, apps });
      const next = reload(requestClubRaise(career, 'ambitious'));
      expect(next).toMatchObject({ weeklyWage: career.weeklyWage, wageReview: { response } });
      expect(requestClubRaise(next, 'standard')).toBe(next);
    });

  it('excludes other clubs, loans, departures, inactive deals, youth, retirees and frozen players', () => {
    const career = saved();
    for (const patch of [{ currentClub: 'New club' }, { loan: { parentClub: 'Parent' } }, { contractYearsLeft: 0 },
      { phase: 'youth' }, { phase: 'transfer_window' }, { retired: true }, { frozenOut: 1 }]) {
      const blocked = { ...career, ...patch } as CareerState;
      expect(clubWageReview(blocked)).toBeNull();
      expect(requestClubRaise(blocked, 'standard')).toBe(blocked);
    }
    career.seasons[career.seasons.length - 1].onLoanFrom = 'Parent';
    expect(clubWageReview(career)).toBeNull();
  });

  it('keeps veteran pricing and refuses a request above the budget', () => {
    const career = { ...saved(), age: 35 };
    expect(clubWageReview(career)).toMatchObject({ standard: 70000 });
    career.weeklyWage = 94000;
    expect(requestClubRaise(career, 'standard').wageReview?.response).toBe('budget');
    career.overall = 78;
    career.weeklyWage = 10000;
    expect(clubWageReview(career)).toMatchObject({ standard: 17000 });
  });

  it('preserves the loyalty discount and payout and bases later extensions on the uncut rate', () => {
    const career = saved();
    delete career.agentId;
    const club = FALLBACK_CLUBS.find(c => c.name === career.currentClub)!;
    const offer = { club, contractYears: 3, wage: 10000, transferFee: 0 };
    const unsigned: CareerState = { ...career, phase: 'contract_offer', pendingOffers: [offer] };
    const signed = acceptOffer(chooseLoyalty(unsigned, offer, 10000, 'loyalty'), offer);
    const next = requestClubRaise({ ...signed, currentClubTier: 2 }, 'standard');
    expect(next.weeklyWage).toBe(63000);
    expect(loyaltyUncutWage(next)).toBe(70000);
    expect(readLoyalty(next)?.deals[0].bonusEuros).toBe(234000);
    expect(signExtension(next).weeklyWage).toBe(80500);
  });

  it('shows both weekly amounts, checks the active career and explains the response', () => {
    let active = saved();
    const original = active;
    const update = (change: (prior: CareerState) => CareerState) => { active = change(active); };
    const view = render(<ClubWageReview career={active} onCareer={update} />);
    fireEvent.click(screen.getByText('Ask Twente for a raise'));
    const ask = screen.getByRole('button', { name: 'Ask for €70,000/wk' });
    const replacement = saved();
    active = replacement;
    fireEvent.click(ask);
    expect(active).toBe(replacement);
    active = original;
    fireEvent.click(ask);
    view.rerender(<ClubWageReview career={active} onCareer={update} />);
    expect(screen.getByRole('status').textContent).toContain('from €10,000/wk to €70,000/wk');
    expect(screen.queryByRole('button')).toBeNull();
    setCurrency('GBP');
    view.rerender(<ClubWageReview career={active} onCareer={update} />);
    expect(screen.getByRole('status').textContent).toContain('£');
    expect(active.weeklyWage).toBe(70000);
  });
});
