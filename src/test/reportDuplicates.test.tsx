import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReportDuplicates } from '@/components/admin/ReportDuplicates';

const mock = vi.hoisted(() => ({
  update: vi.fn(), result: vi.fn(), eq: vi.fn(), is: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => {
    if (table !== 'question_reports') throw new Error(table);
    const query = { select: () => query, eq: mock.eq, is: mock.is, update: mock.update, maybeSingle: mock.result };
    mock.eq.mockReturnValue(query);
    mock.is.mockReturnValue(query);
    mock.update.mockReturnValue(query);
    return query;
  } },
}));

const report = { game_type: 'club-manager', id: 'current', status: 'investigating', duplicate_of: null,
  description: 'Goal missing after replay', created_at: '2026-12-12T00:00:00Z', reopen_count: 1, fix_ref: null, resolved_at: null };
const original = { ...report, id: 'first', description: 'Goal missing in a final' };
const cross = { ...original, id: 'footer', game_type: 'site', description: 'Missing goal in a cup' };
const linked = { ...report, status: 'duplicate', duplicate_of: original.id, resolved_at: '2026-12-19T00:00:00Z' };
const queue = [report, original, cross, { ...linked, id: 'copy', description: 'Duplicate goal' }];
const receipt = { duplicate_of: original.id, status: 'duplicate', resolved: true, resolved_at: linked.resolved_at,
  verified_at: null, verified_by: null, verified_build: null };

beforeEach(() => {
  vi.resetAllMocks();
  mock.result.mockResolvedValue({ data: receipt, error: null });
});
afterEach(cleanup);

function show(current = report, busy = false) {
  const save = vi.fn();
  const view = render(<MemoryRouter><ReportDuplicates report={current} reports={queue} busy={busy} onSaved={save} /></MemoryRouter>);
  return { ...view, save };
}

it('limits initial candidates to the game, excludes self and duplicate chains, and searches all games by terms or ID', () => {
  const view = show();
  fireEvent.click(view.getByText('Link to an original report'));
  expect(view.getAllByRole('radio')).toHaveLength(1);
  expect(view.getByText(original.description)).toBeVisible();
  expect(view.getByText('Confirm duplicate')).toBeDisabled();
  const search = view.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'CuP GOAL' } });
  expect(view.getByText(cross.description)).toBeVisible();
  fireEvent.click(view.getByRole('radio'));
  expect(view.getByText('Confirm duplicate')).toBeEnabled();
  fireEvent.change(search, { target: { value: 'footer' } });
  expect(view.getByText('Confirm duplicate')).toBeDisabled();
  fireEvent.change(search, { target: { value: 'not-found' } });
  expect(view.getByText(/No matching originals/)).toBeVisible();
  expect(mock.update).not.toHaveBeenCalled();
});

it('refuses stale and mismatched writes and keeps the selected candidate for a retry', async () => {
  mock.result.mockResolvedValueOnce({ data: null, error: null })
    .mockResolvedValueOnce({ data: { ...receipt, duplicate_of: 'changed' }, error: null });
  const view = show();
  fireEvent.click(view.getByText('Link to an original report'));
  const candidate = view.getByRole('radio');
  fireEvent.click(candidate);
  const send = view.getByText('Confirm duplicate');
  for (let attempt = 0; attempt < 2; attempt++) {
    fireEvent.click(send);
    await view.findByText(/Link unconfirmed/);
    expect(candidate).toBeChecked();
    expect(view.save).not.toHaveBeenCalled();
  }
  fireEvent.click(send);
  await waitFor(() => expect(view.save).toHaveBeenCalledWith(receipt));
  expect(mock.eq).toHaveBeenCalledWith('id', report.id);
  expect(mock.eq).toHaveBeenCalledWith('status', 'investigating');
  expect(mock.eq).toHaveBeenCalledWith('reopen_count', 1);
  expect(mock.is).toHaveBeenCalledWith('duplicate_of', null);
  expect(mock.is).toHaveBeenCalledWith('fix_ref', null);
  expect(mock.update).toHaveBeenCalledWith({ status: 'duplicate', resolved: true, duplicate_of: original.id, resolved_at: expect.any(String) });
});

it('shows incoming references and keeps the original from being linked to a third submission', () => {
  const view = show(original);
  expect(view.getByText('Linked duplicates (1)')).toBeVisible();
  expect(view.getByRole('link')).toHaveAttribute('href', '/admin/reports#report=copy');
  expect(view.queryByText('Link to an original report')).toBeNull();
});

it('can reassign a duplicate without changing the date of closure or losing its fix reference', async () => {
  const current = { ...linked, fix_ref: '#50' };
  const view = show(current);
  expect(view.getByRole('link')).toHaveAttribute('href', '/admin/reports#report=first');
  fireEvent.click(view.getByText('Change original report'));
  fireEvent.change(view.getByRole('searchbox'), { target: { value: 'footer' } });
  fireEvent.click(view.getByRole('radio'));
  mock.result.mockResolvedValueOnce({ data: { ...receipt, duplicate_of: cross.id }, error: null });
  fireEvent.click(view.getByText('Confirm duplicate'));
  await view.findByText(/Both submissions and their private notes/);
  expect(mock.eq).toHaveBeenCalledWith('duplicate_of', original.id);
  expect(mock.eq).toHaveBeenCalledWith('fix_ref', '#50');
  expect(mock.update).toHaveBeenCalledWith({ status: 'duplicate', resolved: true, duplicate_of: cross.id, resolved_at: current.resolved_at });
});

it('waits for unsaved edits and incomplete queues before accepting a choice', () => {
  const view = show(report, true);
  fireEvent.click(view.getByText('Link to an original report'));
  expect(view.getByRole('radio')).toBeDisabled();
  expect(view.getByText('Confirm duplicate')).toBeDisabled();
});
