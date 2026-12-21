import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import RouteErrorBoundary from '@/components/RouteErrorBoundary';
import ReportSiteIssue from '@/components/game/ReportSiteIssue';
import { buildReportContext } from '@/lib/reportContext';
import { renderFailureCode } from '@/lib/reportFailure';

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
  else Reflect.deleteProperty(navigator, 'clipboard');
});

function brokenPage() {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const err = new TypeError('private message');
  err.stack = 'Private name\n at render (' + location.origin + '/assets/Grid-A1.js:5:12)';
  const Boom = (): never => { throw err; };
  return <RouteErrorBoundary resetKey="grid"><Boom /></RouteErrorBoundary>;
}

it('copies only the reference on request, and opens the existing report form without sending anything', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  render(<>{brokenPage()}<ReportSiteIssue /></>);
  expect(writeText).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Copy error code' }));
  expect(await screen.findByText('Error code copied.')).toBeVisible();
  expect(writeText.mock.calls).toEqual([['TypeError Grid-A1.js:5:12']]);
  fireEvent.click(screen.getByRole('button', { name: 'Report a problem with this page' }));
  expect(await screen.findByRole('dialog')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled();
  expect(buildReportContext({}, 'footer-report-button', false)).not.toHaveProperty('diagnostics');
  expect(buildReportContext({}, 'footer-report-button', true, 'other-game').diagnostics).not.toHaveProperty('renderFailure');
});

it('keeps a selectable manual reference if the clipboard is blocked and handles a missing footer', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => { throw new Error('denied'); } });
  render(brokenPage());
  fireEvent.click(screen.getByRole('button', { name: 'Copy error code' }));
  const field = screen.getByRole('textbox', { name: 'Error code' }) as HTMLInputElement;
  expect(field).toHaveFocus();
  expect(field.value.slice(field.selectionStart!, field.selectionEnd!)).toBe('TypeError Grid-A1.js:5:12');
  expect(screen.getByText(/Use Copy on/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Report a problem with this page' }));
  expect(screen.getByText(/Use Report a problem/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Try this page again' })).toBeEnabled();
});

it('discards a late copy confirmation when another page fails with the same reference', async () => {
  let release!: () => void;
  const writeText = vi.fn(() => new Promise<void>(resolve => { release = resolve; }));
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  const { rerender } = render(brokenPage());
  const copy = screen.getByRole('button', { name: 'Copy error code' });
  fireEvent.click(copy);
  expect(copy).toBeDisabled();
  rerender(<RouteErrorBoundary resetKey="next"><div>Next</div></RouteErrorBoundary>);
  expect(screen.getByText('Next')).toBeVisible();
  rerender(brokenPage());
  await act(async () => release());
  expect(screen.queryByText('Error code copied.')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Copy error code' })).toBeEnabled();
});

it('carries only a same-origin production frame while the broken game is on screen', () => {
  const err = new TypeError('Personal input');
  err.stack = [
    'TypeError: Private name',
    '    at checkout (https://example.invalid/assets/remote.js:5:6)',
    '    at start (' + location.origin + '/assets/index.js?token=private:6:8)',
    '    at game (' + location.origin + '/assets/ClubManager-Q4j7_r.js:8:1201)',
  ].join('\n');
  const Boom = (): never => { throw err; };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rerender } = render(<RouteErrorBoundary resetKey="a"><Boom /></RouteErrorBoundary>);
  const report = buildReportContext({}, 'footer-report-button');
  expect(report.diagnostics).toMatchObject({ renderFailure: 'TypeError ClubManager-Q4j7_r.js:8:1201' });
  expect(JSON.stringify(report)).not.toMatch(/token|private|Personal|remote\.js/i);
  rerender(<RouteErrorBoundary resetKey="b"><p>Next</p></RouteErrorBoundary>);
  expect(buildReportContext().diagnostics).not.toHaveProperty('renderFailure');
});
it('handles unusual errors without leaking their content or throwing again', () => {
  const err = new RangeError('private');
  Object.defineProperty(err, 'stack', { get: () => { throw new Error('private'); } });
  expect(renderFailureCode(err, location.origin)).toBe('RenderError');
  expect(renderFailureCode('private', location.origin)).toBe('RenderError');
  const marker = document.createElement('div');
  marker.setAttribute('data-dukb-render-failure', 'Private input');
  document.body.append(marker);
  try { expect(buildReportContext().diagnostics).not.toHaveProperty('renderFailure'); }
  finally { marker.remove(); }
});
