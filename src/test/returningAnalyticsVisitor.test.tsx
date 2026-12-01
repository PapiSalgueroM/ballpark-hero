// @vitest-environment-options {"url":"https://douknowball.com/"}
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

const gaCookie = '_ga=GA1.1.123456.234567';
const gaTag = 'script[src*="googletagmanager.com/gtag/js"]';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.cookie = '_ga=; Path=/; Max-Age=0';
  document.querySelectorAll(gaTag).forEach(tag => tag.remove());
  Reflect.deleteProperty(window, 'dukbGaLayer');
});

it.each(['US', 'DE'])('waits for the region before keeping or clearing a returning visitor ID in %s', async country => {
  vi.resetModules();
  document.cookie = gaCookie + '; Path=/';
  let resolveTrace!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(resolve => { resolveTrace = resolve; }));
  vi.stubGlobal('fetch', fetch);
  const { CookieConsent } = await import('@/components/CookieConsent');
  await act(async () => { render(<MemoryRouter><CookieConsent inline /></MemoryRouter>); });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(document.querySelector(gaTag)).toBeNull();
  expect(document.cookie).toContain(gaCookie);
  await act(async () => { resolveTrace(new Response('h=douknowball.com\nloc=' + country + '\n', { headers: { 'Content-Type': 'text/plain' } })); });
  expect(document.cookie.includes(gaCookie)).toBe(country === 'US');
  expect(document.querySelectorAll(gaTag)).toHaveLength(country === 'US' ? 1 : 0);
});
