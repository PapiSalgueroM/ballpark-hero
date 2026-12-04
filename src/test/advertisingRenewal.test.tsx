// @vitest-environment-options {"url":"https://douknowball.com/"}
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { publicAdCanonical } from './fixtures/publicAdSlot';

const key = 'cookie-consent-v2';
const day = 86400000;
const now = Date.UTC(2026, 10, 27, 10);
const ad = 'script[src*="adsbygoogle.js"]';
const ga = 'script[src*="gtag/js"][src*="dukbGaLayer"]';
const choice = (advertising: boolean, analytics: boolean, age: number, confirmationAge?: number) => ({
  version: 2, advertising, analytics, analyticsOptIn: 1, updatedAt: now - age * day,
  ...(confirmationAge !== undefined && { advertisingConfirmedAt: now - confirmationAge * day }),
});
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  history.replaceState({}, '', '/');
  publicAdCanonical('/');
  localStorage.clear();
});
afterEach(() => {
  cleanup(); vi.useRealTimers(); vi.unstubAllGlobals();
  document.head.querySelectorAll('script,link[rel="canonical"]').forEach(node => node.remove());
  for (const name of ['gtag', 'dataLayer', 'dukbGaLayer', 'adsbygoogle']) Reflect.deleteProperty(window, name);
});
type PendingTrace = { resolve?: (response: Response) => void };
async function mount(country: string, saved?: ReturnType<typeof choice> | 'accepted' | 'essential', pending?: PendingTrace) {
  if (typeof saved === 'string') localStorage.setItem('cookie-consent', saved);
  else if (saved) localStorage.setItem(key, JSON.stringify(saved));
  vi.stubGlobal('fetch', vi.fn(async () => pending
    ? new Promise<Response>(resolve => { pending.resolve = resolve; })
    : new Response('h=douknowball.com\nloc=' + country + '\n', { headers: { 'Content-Type': 'text/plain' } })));
  const { CookieConsent } = await import('@/components/CookieConsent');
  const { RegionalAdNotice } = await import('@/components/legal/RegionalAdNotice');
  const { PublicFooterAd } = await import('@/components/ads/PublicFooterAd');
  const preferences = await import('@/lib/consentPreferences');
  await act(async () => { render(<BrowserRouter><RegionalAdNotice /><CookieConsent inline /><PublicFooterAd /></BrowserRouter>); });
  return preferences;
}
it.each(['DE', 'GB', 'CH'])('renews a previous yes exactly for advertising in %s', async country => {
  const previous = choice(true, true, 170);
  const consent = await mount(country, previous);
  expect(document.querySelector(ad)).toBeNull();
  expect(document.querySelector(ga)).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Allow advertising' }));
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertisingConfirmedAt: now, updatedAt: previous.updatedAt, analyticsOptIn: 1 });
  expect(consent.getEffectiveConsent()).toEqual({ advertising: true, analytics: true });
  expect(document.querySelectorAll(ad)).toHaveLength(0);
  expect(consent.canRequestGoogleAds()).toBe(false);
  expect(document.querySelectorAll(ga)).toHaveLength(1);
  vi.setSystemTime(now + 10 * day);
  expect(consent.getEffectiveConsent()).toEqual({ advertising: true, analytics: false });
  vi.setSystemTime(now + 30 * day - 1);
  expect(consent.consentPrompt()).toBeNull();
  vi.setSystemTime(now + 30 * day);
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: false });
  expect(consent.consentPrompt()).toBe('renew');
});
it('keeps a saved choice and analytics during a failed country check without requesting ads or a new choice', async () => {
  const previous = choice(true, true, 170);
  const consent = await mount('XX', previous);
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(consent.canRequestGoogleAds()).toBe(false);
  expect(document.querySelector(ad)).toBeNull();
  expect(document.querySelectorAll(ga)).toHaveLength(1);
  expect(localStorage.getItem(key)).toBe(JSON.stringify(previous));
  act(() => consent.openConsentChoices());
  expect(screen.getByRole('region', { name: 'Cookie choices' })).toBeVisible();
});
it.each([
  ['AU', choice(true, true, 181), true], ['US', 'accepted', true], ['US', undefined, true],
  ['AU', choice(false, true, 188), false], ['US', choice(false, false, 230), false], ['AU', 'essential', false],
] as const)('sustains the regional default or an existing refusal in %s', async (country, saved, ads) => {
  const consent = await mount(country, saved);
  const freshUS = country === 'US' && saved === undefined;
  expect(consent.getEffectiveConsent()).toEqual({ advertising: ads, analytics: freshUS });
  expect(document.querySelectorAll(ad)).toHaveLength(ads ? 1 : 0);
  expect(document.querySelectorAll(ga)).toHaveLength(freshUS ? 1 : 0);
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
});
it('waits for the public footer to approach the viewport before allocating its manual slot', async () => {
  let reportIntersection: (visible: boolean) => void = () => {};
  const disconnect = vi.fn();
  const observe = vi.fn();
  const media = window.matchMedia('(min-width: 320px)');
  vi.stubGlobal('matchMedia', () => ({ ...media, matches: true }));
  vi.stubGlobal('IntersectionObserver', class {
    disconnect = disconnect;
    observe = observe;
    constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
      expect(options.rootMargin).toBe('300px 0px');
      reportIntersection = visible => callback([{ isIntersecting: visible }] as IntersectionObserverEntry[], this as unknown as IntersectionObserver);
    }
  });
  await mount('US');

  const footer = document.querySelector('[data-public-footer-ad]');
  expect(footer).not.toBeNull();
  expect(footer).toHaveAttribute('data-awaiting-viewport');
  expect(observe).toHaveBeenCalledWith(footer);
  expect(document.querySelectorAll(ad)).toHaveLength(1);
  act(() => reportIntersection(false));
  expect(footer!.querySelector('ins.adsbygoogle')).toBeNull();

  act(() => reportIntersection(true));
  expect(footer).not.toHaveAttribute('data-awaiting-viewport');
  expect(footer!.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
  expect(disconnect).toHaveBeenCalled();
  act(() => reportIntersection(false));
  expect(footer!.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
});
it('keeps renewal out of saved games and query URLs, then presents it on returning to a public screen', async () => {
  const slots = document.createElement('div');
  slots.id = 'soccer-career-slots';
  document.body.append(slots);
  const consent = await mount('DE', choice(true, false, 31, 31));
  expect(consent.getEffectiveConsent().advertising).toBe(false);
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  act(() => { history.pushState({}, '', '/?test=1'); window.dispatchEvent(new PopStateEvent('popstate')); slots.remove(); });
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  act(() => { history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); });
  fireEvent.click(await screen.findByRole('button', { name: 'Keep advertising off' }));
  expect(document.querySelector(ad)).toBeNull();
  vi.setSystemTime(now + 180 * day - 1);
  expect(consent.consentPrompt()).toBeNull();
  vi.setSystemTime(now + 180 * day);
  expect(consent.consentPrompt()).toBe('choices');
  expect(consent.getEffectiveConsent().advertising).toBe(false);
});
it('asks through Google without adding analytics to an old European bundled choice', async () => {
  const consent = await mount('DE', 'accepted');
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(document.querySelector('script[data-dukb-privacy-messaging]')).not.toBeNull();
  expect(document.querySelectorAll(ad)).toHaveLength(0);
  expect(consent.canRequestGoogleAds()).toBe(false);
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: false });
  expect(document.querySelector(ga)).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
});
it('lets a visitor in a confirmed opt-in country renew an expired grant from Cookie choices', async () => {
  const consent = await mount('CA', choice(true, false, 31, 31));
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(document.querySelector(ad)).toBeNull();
  act(() => consent.openConsentChoices());
  const advertising = screen.getByRole('checkbox', { name: 'Advertising' });
  expect(advertising).not.toBeChecked();
  fireEvent.click(advertising);
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(consent.getEffectiveConsent()).toEqual({ advertising: true, analytics: false });
  expect(document.querySelectorAll(ad)).toHaveLength(1);
  expect(document.querySelector(ga)).toBeNull();
});
it('honors GPC even with recent grants for both purposes', async () => {
  const previous = choice(true, true, 179);
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
  try {
    const consent = await mount('US', previous);
    expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: false });
    expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertising: false, analytics: false, updatedAt: previous.updatedAt });
    vi.setSystemTime(now + day);
    expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: false });
  } finally { Reflect.deleteProperty(navigator, 'globalPrivacyControl'); }
});
it('rejects a future ad timestamp while preserving independently granted analytics', async () => {
  const consent = await mount('DE', choice(true, true, 2, -1));
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: true });
  expect(screen.getByRole('button', { name: 'Allow advertising' })).toBeVisible();
  expect(document.querySelector(ad)).toBeNull();
});
it.each([
  [choice(true, false, 179, 29), true], [choice(false, true, 179), false],
] as const)('resolves the country for a saved ad grant and skips it for a settled ad refusal', async (saved, allowed) => {
  const consent = await mount('US', saved);
  expect(fetch).toHaveBeenCalledTimes(allowed ? 1 : 0);
  expect(consent.getEffectiveConsent().advertising).toBe(allowed);
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(document.querySelectorAll(ad)).toHaveLength(allowed ? 1 : 0);
});
it('keeps an open game and starts one publisher when an expiring grant resolves to the US default', async () => {
  const pending: PendingTrace = {};
  const consent = await mount('US', choice(true, true, 29, 29), pending);
  const analyticsTag = document.querySelector(ga);
  const { holdPendingSave } = await import('@/lib/safeStorage');
  const release = holdPendingSave(() => false);
  try {
    vi.setSystemTime(now + day);
    act(() => window.dispatchEvent(new Event('focus')));
    expect(consent.getEffectiveConsent().advertising).toBe(false);
    expect(consent.getEffectiveConsent().analytics).toBe(true);
    expect(document.querySelector(ad)).toBeNull();
    expect(Reflect.get(window, 'adsbygoogle')).toBeUndefined();
    expect(pending.resolve).toBeTypeOf('function');
    await act(async () => { pending.resolve!(new Response('h=douknowball.com\nloc=US\n', { headers: { 'Content-Type': 'text/plain' } })); });
    expect(consent.getEffectiveConsent().advertising).toBe(true);
    expect(document.querySelectorAll(ad)).toHaveLength(1);
    expect(document.querySelector(ga)).toBe(analyticsTag);
    expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  } finally { release(); }
});
it.each(['protected region', 'withdrawal while waiting'] as const)('never starts a publisher after %s', async reason => {
  const pending: PendingTrace = {};
  const consent = await mount('DE', choice(true, true, 29, 29), pending);
  const { holdPendingSave } = await import('@/lib/safeStorage');
  const release = holdPendingSave(() => false);
  try {
    vi.setSystemTime(now + day);
    act(() => window.dispatchEvent(new Event('focus')));
    expect(Reflect.get(window, 'adsbygoogle')).toBeUndefined();
    if (reason === 'withdrawal while waiting') {
      const raw = JSON.stringify(choice(false, true, 29, 0));
      localStorage.setItem(key, raw);
      act(() => window.dispatchEvent(new StorageEvent('storage', { key, newValue: raw })));
    }
    const country = reason === 'protected region' ? 'DE' : 'US';
    expect(pending.resolve).toBeTypeOf('function');
    await act(async () => { pending.resolve!(new Response('h=douknowball.com\nloc=' + country, { headers: { 'Content-Type': 'text/plain' } })); });
    expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: true });
    expect(Reflect.get(window, 'adsbygoogle')).toBeUndefined();
    expect(document.querySelector(ad)).toBeNull();
    expect(document.querySelector(ga)).not.toBeNull();
  } finally { release(); }
});
