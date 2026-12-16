import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ManagerForm } from '@/components/club-manager/ManagerForm';

it('returns focus to the manager name when taking a job needs a valid name', () => {
  const onConfirm = vi.fn();
  render(<ManagerForm clubName="Crystal Palace" defaultNation="England" onBack={vi.fn()} onConfirm={onConfirm} />);
  const name = screen.getByRole('textbox', { name: 'Manager name' });
  const takeJob = screen.getByRole('button', { name: 'Take the job' });

  takeJob.focus();
  fireEvent.click(takeJob);

  expect(onConfirm).not.toHaveBeenCalled();
  expect(name).toHaveFocus();
  expect(name).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('Give the manager a name, at least 2 characters.');
  expect(name).toHaveAccessibleDescription('Give the manager a name, at least 2 characters.');
  expect(screen.getByRole('button', { name: 'Skip: just manage' })).toBeEnabled();

  fireEvent.change(name, { target: { value: 'Chen Alder' } });
  expect(name).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(takeJob);
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Chen Alder' }), undefined, undefined);
});
