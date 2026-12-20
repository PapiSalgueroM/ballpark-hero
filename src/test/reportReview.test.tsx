import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { ReportReview } from '@/components/admin/ReportReview';

const mock = vi.hoisted(() => ({
  insert: vi.fn(), update: vi.fn(), result: vi.fn(), eq: vi.fn(), is: vi.fn(), read: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => {
    const query = {
      select: () => query, order: () => query, eq: mock.eq, is: mock.is,
      range: mock.read, insert: mock.insert, update: mock.update, maybeSingle: mock.result,
    };
    mock.eq.mockReturnValue(query);
    mock.is.mockReturnValue(query);
    mock.update.mockReturnValue(query);
    if (table !== 'question_reports' && table !== 'question_report_comments') throw new Error(table);
    return query;
  } },
}));
const report = { id: 'report', assigned_to: null, verified_by: null, verified_at: null, status: 'fixed', fix_ref: '#1255' };
const verified = { assigned_to: null, verified_by: 'admin', verified_at: '2026-12-20T09:00:00Z' };

beforeEach(() => {
  vi.resetAllMocks();
  mock.read.mockResolvedValue({ data: [], error: null });
  mock.result.mockResolvedValue({ data: verified, error: null });
});
afterEach(cleanup);

it('uses conditional writes and shows server verification only for saved fixes', async () => {
  const save = vi.fn();
  const view = render(<ReportReview report={report} onSaved={save} busy={false} />);
  fireEvent.click(view.getByText('Mark fix verified'));
  await waitFor(() => expect(save).toHaveBeenCalledWith(verified));
  expect(mock.eq).toHaveBeenCalledWith('status', 'fixed');
  expect(mock.eq).toHaveBeenCalledWith('fix_ref', '#1255');
  expect(mock.is).toHaveBeenCalledWith('verified_at', null);
  view.rerender(<ReportReview report={{ ...report, ...verified }} onSaved={save} busy />);
  expect(view.getByText('Remove verification')).toBeDisabled();
  view.rerender(<ReportReview report={{ ...report, fix_ref: null }} onSaved={save} busy={false} />);
  expect(view.queryByText('Mark fix verified')).toBeNull();
});

it('preserves a refused assignment and does not claim another reviewer’s work', async () => {
  const save = vi.fn();
  mock.result.mockResolvedValueOnce({ data: null, error: null });
  const view = render(<ReportReview report={report} onSaved={save} busy={false} />);
  const owner = view.getByLabelText('Assigned to');
  fireEvent.change(owner, { target: { value: '  Match desk ' } });
  fireEvent.click(view.getByText('Save assignment'));
  expect(await view.findByText(/Not saved/)).toBeVisible();
  expect(owner).toHaveValue('  Match desk ');
  expect(mock.update).toHaveBeenCalledWith({ assigned_to: 'Match desk' });
  expect(mock.is).toHaveBeenCalledWith('assigned_to', null);
  expect(save).not.toHaveBeenCalled();
});

it('retries an unconfirmed comment under one id and reloads the private thread', async () => {
  mock.insert.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ error: { code: '23505' } });
  mock.result.mockResolvedValueOnce({ data: { body: 'Check save' }, error: null });
  const view = render(<ReportReview report={report} onSaved={vi.fn()} busy={false} />);
  const body = view.getByLabelText('Private comment');
  fireEvent.change(body, { target: { value: 'Check save' } });
  const send = view.getByText('Add comment');
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(send);
  await view.findByText(/Not saved/);
  expect(body).toHaveValue('Check save');
  mock.read.mockResolvedValueOnce({ data: [{ id: 'one', body: 'Check save', author_id: 'staff', created_at: verified.verified_at }], error: null });
  fireEvent.click(send);
  await waitFor(() => expect(body).toHaveValue(''));
  expect(mock.insert.mock.calls[0][0].id).toBeTruthy();
  expect(mock.insert.mock.calls[0][0]).toEqual(mock.insert.mock.calls[1][0]);
  expect(await view.findByText('Check save')).toBeVisible();
});
