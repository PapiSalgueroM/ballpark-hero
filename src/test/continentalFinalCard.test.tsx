import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContinentalFinalCard } from '@/components/soccer-career/ContinentalFinalCard';
import type { ContinentalFinalPreview } from '@/lib/soccerCareerContinentalShootout';

const preview: ContinentalFinalPreview = {
  id: 'saved-final-fixture', year: 2032, club: 'Northbridge', opponent: 'Southgate', competition: 'Continental Cup',
  scoreAt90: [1, 1], scoreAfterExtraTime: [2, 2], penaltiesBefore: [3, 4], round: 5, keeperLean: 'left',
};

afterEach(cleanup);

describe('Soccer Career continental final card', () => {
  it('focuses the decision and sends only a confirmed aim for the displayed checkpoint', () => {
    const resolve = vi.fn();
    render(<ContinentalFinalCard preview={preview} canRecover disabled={false} onResolve={resolve} />);
    expect(screen.getByRole('heading', { name: 'Choose the kick for your club' })).toHaveFocus();
    expect(screen.getByText('Northbridge 2-2 Southgate')).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirm the kick' });
    expect(confirm).toBeDisabled();
    const right = screen.getByRole('button', { name: 'Aim right' });
    fireEvent.click(right);
    expect(right).toHaveAttribute('aria-pressed', 'true');
    expect(resolve).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    expect(resolve).toHaveBeenCalledExactlyOnceWith(preview.id, 'right');
  });

  it('keeps an unsupported checkpoint untouched and lets an intact one simulate with the right id', () => {
    const resolve = vi.fn();
    const { rerender } = render(<ContinentalFinalCard preview={null} canRecover={false} disabled={false} onResolve={resolve} />);
    expect(screen.queryByRole('button', { name: 'Simulate kick' })).not.toBeInTheDocument();
    rerender(<ContinentalFinalCard preview={null} canRecover disabled onResolve={resolve} />);
    expect(screen.getByRole('button', { name: 'Simulate kick' })).toBeDisabled();
    rerender(<ContinentalFinalCard preview={null} canRecover disabled={false} onResolve={resolve} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simulate kick' }));
    expect(resolve).toHaveBeenLastCalledWith(null, 'fast');
    rerender(<ContinentalFinalCard preview={preview} canRecover disabled={false} onResolve={resolve} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simulate kick' }));
    expect(resolve).toHaveBeenLastCalledWith(preview.id, 'fast');
  });
});
