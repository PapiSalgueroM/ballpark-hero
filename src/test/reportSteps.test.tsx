import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReportQuestion from '@/components/game/ReportQuestion';
import ReportSiteIssue from '@/components/game/ReportSiteIssue';
import { hasReportSteps, reportDescription, reportReason } from '@/lib/reportReasons';

const db = vi.hoisted(() => ({ relay: vi.fn(), insert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: db.relay }, from: () => ({ insert: db.insert }) },
}));

beforeEach(() => {
  vi.useFakeTimers();
  window.history.replaceState({}, '', '/soccer-career');
  db.relay.mockReset().mockResolvedValue({ data: { ok: true } });
  db.insert.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); });

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const edit = (name: string, value: string) => fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
const frequency = (value: string) => fireEvent.change(screen.getByRole('combobox', { name: 'How often does it happen?' }), { target: { value } });
const payload = (index = 0) => db.relay.mock.calls[index][1].body;

for (const form of ['game', 'footer']) describe(form + ' report steps', () => {
  const send = async () => act(async () => { click(form === 'game' ? 'Submit Report' : 'Send report'); });
  function start() {
    render(form === 'game' ? <ReportQuestion gameType="soccer-career" gameContext={{ screen: 'fixture' }} /> : <ReportSiteIssue />);
    click('Report a problem');
    click('Bug');
    fireEvent.change(screen.getByRole('combobox', { name: 'Specific issue (optional)' }), { target: { value: 'Save or load' } });
    edit('Describe the problem', ' The season starts over. ');
    click('Add steps to reproduce');
    edit('Steps to reproduce', ' 1. Finish the cup\n2. Load slot 3 ');
    edit('Expected result', ' Resume after the final. ');
    frequency('Every time');
  }

  it('sends written steps through both paths without diagnostics and resets on success', async () => {
    db.relay.mockRejectedValue(new Error('offline'));
    start();
    fireEvent.click(screen.getByRole('checkbox', { name: /Include game and browser details/ }));
    await send();
    expect(payload().description).toBe('Save or load: The season starts over.\n\nSteps to reproduce\n1. Finish the cup\n2. Load slot 3\n\nExpected result\nResume after the final.\n\nHow often\nEvery time');
    expect(payload().game_context).toEqual({ source: form === 'game' ? 'game-report-button' : 'footer-report-button',
      date: expect.any(String), submittedAt: expect.any(String), path: '/soccer-career', contextTruncated: false });
    expect(db.insert).toHaveBeenCalledExactlyOnceWith(payload());
    await act(async () => { vi.advanceTimersByTime(1600); });
    click('Report a problem'); click('Bug'); click('Add steps to reproduce');
    expect(screen.getByRole('textbox', { name: 'Steps to reproduce' })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: 'Expected result' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'How often does it happen?' })).toHaveValue('');
  });

  it.each(['Exclude steps from report', 'Idea'])('omits all hidden answers after choosing %s', async action => {
    start();
    click(action);
    expect(screen.queryByRole('textbox', { name: 'Steps to reproduce' })).not.toBeInTheDocument();
    await send();
    expect(payload().description).toBe((action === 'Idea' ? 'Idea' : 'Save or load') + ': The season starts over.');
    expect(JSON.stringify(payload())).not.toMatch(/Load slot|Resume after|Every time/);
  });

  it('retains a newer list of steps through a late response and a failed retry', async () => {
    let finish!: (result: unknown) => void;
    db.relay.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    start(); await send();
    edit('Steps to reproduce', 'Try a penalty shootout');
    await act(async () => { finish({ data: { ok: true } }); });
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(payload().description).not.toContain('shootout');
    db.relay.mockRejectedValueOnce(new Error('offline'));
    db.insert.mockResolvedValueOnce({ error: { message: 'offline' } });
    await send();
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Steps to reproduce' })).toHaveValue('Try a penalty shootout');
    expect(payload(1).description).toContain('shootout');
    await send();
    expect(payload(2)).toEqual(payload(1));
  });

  it('allows a wrong answer with an expected result alone and keeps the original reason', async () => {
    start(); click('Wrong answer'); edit('Steps to reproduce', '  \n '); frequency('');
    edit('Describe the problem', 'The answer was rejected'); edit('Expected result', 'Accept this spelling');
    await send();
    expect(payload().description).toBe('Wrong answer: The answer was rejected\n\nExpected result\nAccept this spelling');
    expect(hasReportSteps(payload().description)).toBe(false);
    expect(reportReason(payload().description)).toBe('Wrong answer');
  });
});

it('fits the full message under the existing relay and database limits and preserves Unicode', () => {
  const word = '⚽'.repeat(500);
  const steps = 'é'.repeat(800);
  const expected = '🌍'.repeat(200);
  const message = reportDescription('Display or controls', word, { include: true, steps, expected, frequency: 'Every time' });
  expect(message.length).toBeLessThanOrEqual(2000);
  for (const value of [word, steps, expected, 'Every time']) expect(message).toContain(value);
  expect(hasReportSteps(message)).toBe(true);
  expect(hasReportSteps('Bug: Steps to reproduce')).toBe(false);
  expect(hasReportSteps('Bug: Issue\n\nSteps to reproduce\n\nExpected result\nwin')).toBe(false);
});
