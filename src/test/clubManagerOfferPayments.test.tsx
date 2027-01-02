import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { AppearanceFee, CareerState } from '@/lib/clubManager';
import { TransferPaymentOrder } from '@/components/club-manager/TransferPaymentOrder';

const signed = { season: 1, week: 0 };
const triggered = { season: 1, week: 5 };
const fee: AppearanceFee = {
  version: 1, id: 'first', buyer: 'Freiburg', seller: 'Sassuolo', player: 'Berardi', playerId: 'berardi',
  signed, triggered, status: 'due', threshold: 5, appearances: 5, lastAppearance: triggered,
  amount: 23.3, paid: 0.57, lastPaid: triggered, payments: [{ ...triggered, amount: 0.57 }],
};
function returning(appearanceFees: AppearanceFee[] = [fee]) {
  const deal = { version: 2, plan: 'loan', buyer: 'Freiburg', seller: 'Marseille', playerId: 'silva', player: 'Lucas Silva',
    paid: 0, total: 13.5, payments: [], signed } as const;
  return {
    clubName: 'Lazio', season: 2, week: 3, exactTransferCosts: 1, appearanceFees,
    transferInstalments: [
      { ...deal, id: 'loan:1', part: 1, amount: 12.5, due: { season: 2, week: 0 } },
      { ...deal, id: 'loan:2', part: 2, amount: 1, due: { season: 3, week: 0 } },
    ],
  } as unknown as CareerState;
}

describe('Transfer debts before taking a job', () => {
  it('counts the outstanding appearance bill once in both joining dates and keeps both receipts separate', () => {
    const career = returning();
    const original = JSON.stringify(career);
    const { container, rerender } = render(<TransferPaymentOrder career={career} buyer="Freiburg" when="choice" />);
    expect(Array.from(container.querySelectorAll('dd'), el => el.textContent)).toEqual(['£35,230,000', '£36,230,000']);
    const rows = container.querySelectorAll('li');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('1. Sassuolo');
    expect(rows[0]).toHaveTextContent('£22,730,000');
    expect(rows[1]).toHaveTextContent('2. Marseille');
    expect(rows[2]).toHaveTextContent('3. Marseille');
    rerender(<TransferPaymentOrder career={career} buyer="Freiburg" when="summer" />);
    expect(container).toHaveTextContent('£36,230,000 due when you start next season.');
    expect(JSON.stringify(career)).toBe(original);
  });

  it('explains the different payment order for immediate appointments in older saves', () => {
    const career = returning();
    delete career.exactTransferCosts;
    const { container, rerender } = render(<TransferPaymentOrder career={career} buyer="Freiburg" when="choice" />);
    expect(Array.from(container.querySelectorAll('dd'), el => el.textContent)).toEqual(['£35,230,000', '£36,230,000']);
    expect(container).toHaveTextContent('Join now and the club pays instalments first.');
    expect(container).toHaveTextContent('Summer payment order (3)');
    rerender(<TransferPaymentOrder career={career} buyer="Freiburg" when="summer" />);
    expect(container).not.toHaveTextContent('Join now');
    expect(container).toHaveTextContent('The first £22,730,000 goes to appearance fees.');
  });

  it('shows appearance-only offers in the order in which the club settles them', () => {
    const career = returning([fee, { ...fee, id: 'second', player: 'Boyd', playerId: 'boyd', seller: 'Celtic', generated: true }]);
    delete career.transferInstalments;
    const { container } = render(<TransferPaymentOrder career={career} buyer="Freiburg" when="summer" />);
    expect(container).toHaveTextContent('£45,460,000');
    const rows = container.querySelectorAll('li');
    expect(rows[0]).toHaveTextContent('Berardi');
    expect(rows[1]).toHaveTextContent('Boyd (generated)');
  });

  it('excludes another buyer, untriggered, voided and paid add-ons', () => {
    const tracking: AppearanceFee = { ...fee, triggered: undefined, paid: 0, payments: [], lastPaid: undefined,
      appearances: 4, status: 'tracking' };
    const career = returning([tracking, { ...tracking, id: 'void', status: 'void', closed: triggered },
      { ...fee, id: 'paid', status: 'paid', closed: triggered, paid: 23.3, payments: [{ ...triggered, amount: 23.3 }] },
      { ...fee, id: 'other', buyer: 'Lazio' }]);
    const { container } = render(<TransferPaymentOrder career={career} buyer="Freiburg" when="choice" />);
    expect(Array.from(container.querySelectorAll('dd'), el => el.textContent)).toEqual(['£12,500,000', '£13,500,000']);
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  it('keeps instalment links attached to the right payment after a higher priority claim', () => {
    const onPick = vi.fn();
    const { container } = render(<TransferPaymentOrder career={returning()} buyer="Freiburg" when="current" onPick={onPick} />);
    const rows = container.querySelectorAll('li');
    expect(rows[0].querySelector('button')).toBeNull();
    fireEvent.click(rows[2].querySelector('button')!);
    expect(onPick).toHaveBeenCalledWith('loan:2');
  });

  it('withholds the total if a claim is dated after the current week', () => {
    const future = { season: 2, week: 4 };
    const career = returning([{ ...fee, lastPaid: future, payments: [{ ...future, amount: 0.57 }] }]);
    const { container } = render(<TransferPaymentOrder career={career} buyer="Freiburg" when="summer" />);
    expect(container).toHaveTextContent("couldn't check");
    expect(container).not.toHaveTextContent('£');
  });

  it('does not quote a misleading total for a duplicate claim', () => {
    const { container } = render(<TransferPaymentOrder career={returning([fee, fee])} buyer="Freiburg" when="choice" />);
    expect(container).toHaveTextContent("couldn't check");
    expect(container.querySelectorAll('dd')).toHaveLength(0);
  });
});
