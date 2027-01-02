import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ManagerForm } from '@/components/club-manager/ManagerForm';

// Load the real form and homeland list before timing the name interaction.
// Each case gets a fresh form and callback.
let onConfirm: ReturnType<typeof vi.fn>;
beforeEach(() => {
  onConfirm = vi.fn();
  render(<ManagerForm clubName="Crystal Palace" defaultNation="England" onBack={vi.fn()} onConfirm={onConfirm} />);
});

it('offers a first-screen start without asking for a name or writing a save on mount', () => {
  const field = within(screen.getByLabelText('Manager name').parentElement!);
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(field.getByRole('button', { name: 'Play without a name' }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(null, undefined, undefined);
});

it('validates a first-screen name and never silently falls back to an anonymous start', () => {
  const name = screen.getByLabelText('Manager name');
  const field = within(name.parentElement!);
  fireEvent.change(name, { target: { value: 'X' } });
  expect(field.queryByRole('button', { name: 'Play without a name' })).toBeNull();
  fireEvent.click(field.getByRole('button', { name: 'Start career' }));
  expect(name).toHaveFocus();
  expect(name).toHaveAttribute('aria-invalid', 'true');
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: ' Chen Alder ' } });
  fireEvent.click(field.getByRole('button', { name: 'Start career' }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Chen Alder' }), undefined, undefined);
});

it('returns focus to the manager name when taking a job needs a valid name', () => {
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

it('shows the reason with the field again on every failed attempt', () => {
  const name = screen.getByLabelText('Manager name');
  const job = screen.getByRole('button', { name: 'Take the job' });
  const field = within(name.parentElement!);
  const reveal = vi.fn(() => expect(field.getByRole('alert')).toBeInTheDocument());
  Object.defineProperty(name.parentElement!, 'scrollIntoView', { value: reveal });
  expect(job).toHaveAccessibleDescription(/add a manager name/i);
  fireEvent.keyDown(name, { key: 'Enter' });
  expect(reveal).not.toHaveBeenCalled();
  for (const value of ['   ', 'X', 'Alex123']) {
    fireEvent.change(name, { target: { value } });
    job.focus();
    fireEvent.click(job);
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription(field.getByRole('alert').textContent!);
    expect(onConfirm).not.toHaveBeenCalled();
  }
  expect(reveal).toHaveBeenCalledTimes(3);
  expect(reveal).toHaveBeenLastCalledWith(expect.objectContaining({ block: 'center' }));
  fireEvent.change(name, { target: { value: '  Chen Alder  ' } });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(job).toHaveAccessibleDescription(/Crystal Palace as Chen Alder/);
  expect(reveal).toHaveBeenCalledTimes(3);
  expect(field.getByRole('button', { name: 'Start career' })).toBeEnabled();
  expect(onConfirm).not.toHaveBeenCalled();
});

it('keeps the job settings when starting beside the corrected name', () => {
  const name = screen.getByLabelText('Manager name');
  fireEvent.click(screen.getByText('Hard'));
  fireEvent.click(screen.getByText('Autumn'));
  fireEvent.click(screen.getByRole('switch'));
  fireEvent.click(screen.getByRole('button', { name: 'Take the job' }));
  expect(name).toHaveFocus();
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: '  Chen Alder  ' } });
  fireEvent.click(within(name.parentElement!).getByRole('button', { name: 'Start career' }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Chen Alder' }), 'autumn',
    { level: 'hard', noSack: true });
});

it('starts without a name only by choice and keeps the selected options', () => {
  fireEvent.click(screen.getByText('Impossible'));
  fireEvent.click(screen.getByRole('switch'));
  fireEvent.click(screen.getByRole('button', { name: 'Take the job' }));
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Play without a name' }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(null, undefined, { level: 'legend', noSack: true });
});

it('accepts Enter after a correction without submitting during text composition or key repeat', () => {
  const name = screen.getByLabelText('Manager name');
  fireEvent.click(screen.getByRole('button', { name: 'Take the job' }));
  fireEvent.change(name, { target: { value: 'Chen Alder' } });
  fireEvent.keyDown(name, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(name, { key: 'Enter', keyCode: 229 });
  fireEvent.keyDown(name, { key: 'Enter', repeat: true });
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.keyDown(name, { key: 'Enter' });
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Chen Alder' }), undefined, undefined);
});
