import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import RouteErrorBoundary from '@/components/RouteErrorBoundary';
import { buildReportContext } from '@/lib/reportContext';
import { renderFailureCode } from '@/lib/reportFailure';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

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
