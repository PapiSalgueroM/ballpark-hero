// @vitest-environment-options {"url":"https://douknowball.com/"}
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mountPublicFooterSlot, publicAdCanonical } from './fixtures/publicAdSlot';

const key = 'cookie-consent-v2';
const publisher = () => document.querySelector('script[src*="adsbygoogle.js"]');
const analyticsTag = () => document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
const messaging = () => document.querySelector<HTMLScriptElement>('script[data-dukb-privacy-messaging]');
const record = (advertising: boolean) => JSON.stringify({ version: 2, advertising, analytics: false, updatedAt: Date.now(), advertisingConfirmedAt: Date.now() });
// Synthetic TCData only. No live user record or provider traffic is used in tests.
const active = {
  gdprApplies: true, cmpId: 300, cmpStatus: 'loaded', eventStatus: 'tcloaded', isServiceSpecific: true,
  tcString: 'C' + 'A'.repeat(48), purpose: { consents: { 1: true }, legitimateInterests: { 2: true, 7: true, 9: true, 10: true } },
  vendor: { consents: { 755: true }, legitimateInterests: { 755: true } },
};
beforeEach(() => {
  vi.resetModules();
  history.replaceState({}, '', '/');
  publicAdCanonical('/');
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    matches: true, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
});
afterEach(() => {
  cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear();
  document.documentElement.removeAttribute('data-dukb-ad-load-failed');
  document.head.innerHTML = ''; document.body.innerHTML = '';
  for (const name of ['googlefc', 'adsbygoogle', 'gtag', 'dataLayer', 'dukbGaLayer']) Reflect.deleteProperty(window, name);
  Reflect.deleteProperty(navigator, 'globalPrivacyControl');
});

it('allows a delayed recovery message after publisher failure only on approved public content', async () => {
  await visit('US');
  const provider = Reflect.get(window, 'googlefc');
  provider.MessageTypeEnum = { AD_BLOCKING: 'ad_blocking' };
  const decide = () => {
    const proceed = vi.fn();
    provider.controlledMessagingFunction({ proceed });
    return proceed.mock.calls[0];
  };
  expect(publisher()).not.toBeNull();
  await act(async () => { publisher()!.dispatchEvent(new Event('error')); });
  expect(document.documentElement).toHaveAttribute('data-dukb-ad-load-failed');
  expect(decide()).toEqual([true]);
  const { loadAdSense, loadPublicAdPublisher } = await import('@/lib/consentedScripts');
  loadPublicAdPublisher();
  expect(loadAdSense(mountPublicFooterSlot())).toBe(false);
  expect(publisher()).toBeNull();
  const canonical = document.querySelector('link[rel=canonical]')!;
  for (const [path, expected] of [
    ['/about', [true]], ['/missing-xi', [false, ['ad_blocking']]], ['/privacy', [false]], ['/about?slot=1', [false]],
  ] as const) {
    history.replaceState({}, '', path);
    canonical.setAttribute('href', 'https://douknowball.com' + location.pathname);
    expect(decide()).toEqual(expected);
  }
  history.replaceState({}, '', '/about');
  const robots = document.createElement('meta');
  robots.name = 'robots'; robots.content = 'noindex';
  document.head.appendChild(robots); expect(decide()).toEqual([false]); robots.remove();
  const privateScreen = document.createElement('section');
  privateScreen.setAttribute('data-dukb-set-aside', '');
  document.body.appendChild(privateScreen); expect(decide()).toEqual([false]); privateScreen.remove();
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
  expect(decide()).toEqual([false]);
  Reflect.deleteProperty(navigator, 'globalPrivacyControl');
  localStorage.setItem(key, record(false)); expect(decide()).toEqual([false]);
  expect(publisher()).toBeNull();
});

async function visit(country: string, showFooter = false) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('h=douknowball.com\nloc=' + country, { headers: { 'content-type': 'text/plain' } })));
  const { CookieConsent } = await import('@/components/CookieConsent');
  const { RegionalAdNotice } = await import('@/components/legal/RegionalAdNotice');
  const { PublicFooterAd } = await import('@/components/ads/PublicFooterAd');
  const Footer = showFooter ? (await import('@/components/game/Footer')).Footer : null;
  await act(async () => { render(<BrowserRouter><RegionalAdNotice /><CookieConsent /><PublicFooterAd />{Footer && <Footer />}</BrowserRouter>); });
  return import('@/lib/consentPreferences');
}

it.each([
  ['CA', true, false, false], ['AU', true, true, false], ['NZ', true, true, false], ['US', true, true, true],
  ['GB', false, false, false], ['ZZ', false, false, true],
] as const)('keeps the footer funding note independent of advertising permission in %s', async (country, note, ads, optOut) => {
  const consent = await visit(country, true);
  const text = screen.queryByText('Ads help keep the games free. Thanks for playing.');
  if (note) expect(text).toBeVisible();
  else expect(text).toBeNull();
  expect(consent.canRequestGoogleAds()).toBe(ads);
  expect(Boolean(publisher())).toBe(ads);
  expect(Boolean(screen.queryByRole('button', { name: 'Do Not Sell or Share My Personal Information' }))).toBe(optOut);
  expect(localStorage.getItem(key)).toBeNull();
});

it('uses a new Google decision alone for a returning European visitor with a bundled acceptance', async () => {
  localStorage.setItem('cookie-consent', 'accepted');
  const consent = await visit('GB');
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(publisher()).toBeNull();
  expect(analyticsTag()).toBeNull();
  let answer!: (data: typeof active, success: boolean) => void;
  vi.stubGlobal('__tcfapi', (_command: string, _version: number, callback: typeof answer) => { answer = callback; });
  const provider = Reflect.get(window, 'googlefc');
  act(() => provider.callbackQueue[0].CONSENT_API_READY());
  act(() => answer(active, true));
  expect(consent.canRequestGoogleAds()).toBe(true);
  expect(publisher()).not.toBeNull();
  expect(analyticsTag()).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
});

it.each(['legacy essential', 'saved refusal'])('still suppresses the Google prompt for %s', async refusal => {
  localStorage.setItem('cookie-consent', refusal === 'legacy essential' ? 'essential' : 'accepted');
  if (refusal === 'saved refusal') localStorage.setItem(key, record(false));
  const consent = await visit('GB');
  expect(messaging()).toBeNull();
  expect(publisher()).toBeNull();
  expect(analyticsTag()).toBeNull();
  expect(consent.canRequestGoogleAds()).toBe(false);
});

it.each([[true, 31], [false, 181]] as const)('reports the US opt-out status from the effective advertising gate, with old choice %s at day %i', async (advertising, age) => {
  const updatedAt = Date.now() - age * 86400000;
  localStorage.setItem(key, JSON.stringify({ version: 2, advertising, analytics: false, updatedAt, advertisingConfirmedAt: updatedAt }));
  const consent = await visit('US', true);
  expect(screen.getByRole('button', { name: 'Do Not Sell or Share My Personal Information' })).toBeVisible();
  expect(consent.canRequestGoogleAds()).toBe(advertising);
  const status = screen.queryByText('Site advertising is off on this browser.');
  if (advertising) expect(status).toBeNull();
  else expect(status).toBeVisible();
});

it('starts recovery on an eligible SPA visit after the publisher failed on a game', async () => {
  const canonical = document.querySelector('link[rel=canonical]')!;
  const move = (path: string) => {
    history.pushState({}, '', path);
    canonical.setAttribute('href', 'https://douknowball.com' + path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  move('/missing-xi');
  await visit('US');
  expect(messaging()).toBeNull(); expect(publisher()).not.toBeNull();
  await act(async () => { publisher()!.dispatchEvent(new Event('error')); });
  expect(document.documentElement).toHaveAttribute('data-dukb-ad-load-failed');
  await act(async () => { move('/privacy'); });
  expect(messaging()).toBeNull();
  await act(async () => { move('/about'); });
  expect(messaging()).not.toBeNull();
  expect(document.querySelectorAll('iframe[name="googlefcPresent"]')).toHaveLength(1);
  expect(publisher()).toBeNull(); expect(document.querySelector('[data-dukb-manual-ad]')).toBeNull();
});

it.each(['DE', 'GB', 'CH'])('holds manual and automatic ads in %s through readiness, denial and withdrawal', async country => {
  let tc!: (data: object | null, success: boolean) => void;
  const api = vi.fn((command, _version, callback) => { if (command === 'addEventListener') tc = callback; });
  const consent = await visit(country);
  expect(messaging()?.src).toBe('https://fundingchoicesmessages.google.com/i/pub-2929318086316376?ers=1');
  expect(document.querySelector('iframe[name="googlefcPresent"]')).not.toBeNull();
  expect(publisher()).toBeNull();
  const provider = Reflect.get(window, 'googlefc');
  provider.MessageTypeEnum = { AD_BLOCKING: 'ad_blocking' };
  const proceed = vi.fn();
  provider.controlledMessagingFunction({ proceed });
  expect(proceed).toHaveBeenCalledWith(false, ['ad_blocking']);
  vi.stubGlobal('__tcfapi', api);
  act(() => provider.callbackQueue[0].CONSENT_API_READY());
  expect(api).toHaveBeenCalledWith('addEventListener', 2, expect.any(Function));
  for (const data of [
    null, { ...active, cmpId: 42 }, { ...active, isServiceSpecific: false }, { ...active, gdprApplies: false },
    { ...active, eventStatus: 'cmpuishown' }, { ...active, cmpStatus: 'stub' }, { ...active, tcString: 'invalid' },
    { ...active, purpose: { consents: {}, legitimateInterests: active.purpose.legitimateInterests } },
    { ...active, vendor: { consents: {}, legitimateInterests: { 755: true } } },
    { ...active, publisher: { restrictions: { 7: { 755: 0 } } } }, { ...active, publisher: { restrictions: { 9: { 755: 1 } } } },
  ]) {
    act(() => tc(data, true)); expect(consent.canRequestGoogleAds()).toBe(false); expect(publisher()).toBeNull();
  }
  act(() => tc(active, false)); expect(publisher()).toBeNull();
  act(() => tc(active, true)); expect(publisher()).not.toBeNull();
  expect(document.querySelectorAll('script[data-dukb-privacy-messaging]')).toHaveLength(1);
  expect(localStorage.getItem(key)).toBeNull();
  act(() => tc({ ...active, eventStatus: 'useractioncomplete', vendor: { consents: {} } }, true));
  expect(consent.canRequestGoogleAds()).toBe(false); expect(publisher()).toBeNull();
  expect(document.querySelector('[data-dukb-manual-ad]')).toBeNull();
  expect(Reflect.get(window, 'adsbygoogle').pauseAdRequests).toBe(1);
});

it('starts the certified message on a direct Soccer Career visit before the ad surface is ready', async () => {
  history.replaceState({}, '', '/soccer-career/?utm_source=search');
  publicAdCanonical('/soccer-career');
  const placeholder = vi.fn();
  vi.stubGlobal('__tcfapi', placeholder);
  const consent = await visit('DE');
  expect(messaging()).toBeNull();
  expect(publisher()).toBeNull();

  await act(async () => {
    document.body.insertAdjacentHTML('beforeend', '<span data-soccer-admitted></span>');
  });
  expect(messaging()).not.toBeNull();
  expect(publisher()).toBeNull();
  expect(placeholder).not.toHaveBeenCalled();

  const provider = Reflect.get(window, 'googlefc');
  const proceed = vi.fn();
  provider.controlledMessagingFunction({ proceed });
  expect(proceed).toHaveBeenCalledWith(true);
  provider.MessageTypeEnum = { AD_BLOCKING: 'ad_blocking' };
  provider.controlledMessagingFunction({ proceed });
  expect(proceed).toHaveBeenLastCalledWith(false, ['ad_blocking']);

  let answer!: (data: object, success: boolean) => void;
  vi.stubGlobal('__tcfapi', (_command: string, _version: number, callback: typeof answer) => { answer = callback; });
  act(() => provider.callbackQueue[0].CONSENT_API_READY());
  act(() => answer({ ...active, eventStatus: 'cmpuishown' }, true));
  expect(consent.canRequestGoogleAds()).toBe(false);
  expect(publisher()).toBeNull();
  act(() => answer(active, true));
  expect(consent.canRequestGoogleAds()).toBe(true);
  expect(publisher()).toBeNull();

  await act(async () => {
    document.body.insertAdjacentHTML('beforeend', '<span data-soccer-backup-clear></span>');
  });
  expect(publisher()).not.toBeNull();
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
  expect(localStorage.getItem(key)).toBeNull();
});

it('keeps the European message and ads off the Soccer Career saves address', async () => {
  history.replaceState({}, '', '/soccer-career?view=saves');
  publicAdCanonical('/soccer-career');
  document.body.insertAdjacentHTML('beforeend', '<span data-soccer-admitted></span><span data-soccer-backup-clear></span>');
  await visit('GB');
  expect(messaging()).toBeNull();
  expect(publisher()).toBeNull();
});

it.each(['GPC', 'denial', 'unknown', 'private page'])('keeps ad and messaging tags absent for %s', async condition => {
  if (condition === 'GPC') Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
  if (condition === 'denial' || condition === 'unknown') localStorage.setItem(key, record(condition === 'unknown'));
  if (condition === 'private page') history.replaceState({}, '', '/?access_token=qa');
  await visit(condition === 'unknown' ? 'XX' : 'DE');
  expect(publisher()).toBeNull(); expect(messaging()).toBeNull();
});

it('requires both an explicit site opt-in and Google CMP consent for European personalization', async () => {
  let answer!: (data: object, success: boolean) => void;
  const consent = await visit('DE');
  const provider = Reflect.get(window, 'googlefc');
  vi.stubGlobal('__tcfapi', (_command: string, _version: number, callback: typeof answer) => { answer = callback; });
  act(() => provider.callbackQueue[0].CONSENT_API_READY());
  const personalized = { ...active, purpose: { ...active.purpose, consents: { 1: true, 3: true, 4: true } } };
  act(() => answer(personalized, true));
  const tag = publisher();
  expect(tag).not.toBeNull();
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);

  act(() => consent.openConsentChoices());
  const choice = screen.getByRole('checkbox', { name: 'Personalized ads' });
  expect(choice).not.toBeChecked();
  fireEvent.click(choice);
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(localStorage.getItem(key)).toBeNull();
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(0);

  act(() => answer({ ...personalized, publisher: { restrictions: { 4: { 755: 0 } } } }, true));
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
  expect(publisher()).toBe(tag);
  act(() => answer(personalized, true));
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(0);
  act(() => answer(active, true));
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
  expect(publisher()).toBe(tag);
});

it('saves and withdraws personalization without renewing advertising or analytics', async () => {
  const recordTime = Date.now() - 86400000;
  const saved = JSON.stringify({ version: 2, advertising: true, analytics: false, updatedAt: recordTime, advertisingConfirmedAt: recordTime });
  localStorage.setItem(key, saved);
  const consent = await visit('US');
  const tag = publisher();
  expect(tag).not.toBeNull();
  const choosePersonalization = () => {
    act(() => consent.openConsentChoices());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Personalized ads' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  };
  choosePersonalization();
  expect(localStorage.getItem(key)).toBe(saved);
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(0);
  choosePersonalization();
  expect(localStorage.getItem(key)).toBe(saved);
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
  expect(publisher()).toBe(tag);
  expect(analyticsTag()).toBeNull();
});

it('keeps personalization separate from regional defaults and clears the grant when GPC appears', async () => {
  const consent = await visit('US');
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
  act(() => consent.openConsentChoices());
  fireEvent.click(screen.getByRole('checkbox', { name: 'Personalized ads' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(localStorage.getItem(key)).toBeNull();
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(0);
  expect(localStorage.getItem('dukb-ad-personalization-v1')).not.toBeNull();

  Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
  act(() => window.dispatchEvent(new Event('focus')));
  expect(localStorage.getItem('dukb-ad-personalization-v1')).toBeNull();
  expect(publisher()).toBeNull();
  expect(window.adsbygoogle.requestNonPersonalizedAds).toBe(1);
});

it('keeps an expired advertising confirmation expired when choosing analytics alone', async () => {
  const adDecision = Date.now() - 31 * 86400000;
  localStorage.setItem(key, JSON.stringify({
    version: 2, advertising: true, analytics: false, updatedAt: adDecision, advertisingConfirmedAt: adDecision,
  }));
  const consent = await visit('CA');
  act(() => consent.openConsentChoices());
  fireEvent.click(screen.getByRole('checkbox', { name: 'Google Analytics' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertisingConfirmedAt: adDecision, analytics: true });
  expect(publisher()).toBeNull();
  expect(analyticsTag()).not.toBeNull();
});

it.each(['CA', 'BR'])('offers nonblocking, separate choices in %s while holding the defaults off', async country => {
  await visit(country, true);
  expect(publisher()).toBeNull(); expect(messaging()).toBeNull();
  expect(analyticsTag()).toBeNull();
  expect(screen.getByText('Ads help keep the games free. Thanks for playing.')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cookie choices' }));
  const advertising = screen.getByRole('checkbox', { name: 'Advertising' });
  expect(advertising).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Google Analytics' })).not.toBeChecked();
  fireEvent.click(advertising);
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(publisher()).not.toBeNull(); expect(messaging()).not.toBeNull();
  expect(analyticsTag()).toBeNull();
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertising: true, analytics: false });
});

it('keeps a regional analytics default separate when saving only an advertising edit', async () => {
  const consent = await visit('US');
  act(() => consent.openConsentChoices());
  expect(screen.getByRole('checkbox', { name: 'Google Analytics' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Advertising' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertising: false, analytics: false, useAnalyticsDefault: true });
  expect(publisher()).toBeNull();
});

it.each(['analytics only', 'withdraw advertising'])('preserves a Google-only European decision through a site settings edit: %s', async edit => {
  const consent = await visit('DE');
  let answer!: (data: typeof active, success: boolean) => void;
  vi.stubGlobal('__tcfapi', (_command: string, _version: number, callback: typeof answer) => { answer = callback; });
  const provider = Reflect.get(window, 'googlefc');
  act(() => provider.callbackQueue[0].CONSENT_API_READY());
  act(() => answer(active, true));
  const tag = publisher();
  expect(tag).not.toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  expect(consent.getEffectiveConsent().advertising).toBe(false);
  act(() => consent.openConsentChoices());
  const ad = screen.getByRole('checkbox', { name: 'Advertising' });
  expect(ad).toBeChecked();
  const frame = document.createElement('iframe');
  document.querySelector('[data-dukb-manual-ad]')!.appendChild(frame);
  document.cookie = '__gads=qa; path=/';
  fireEvent.click(edit === 'analytics only' ? screen.getByRole('checkbox', { name: 'Google Analytics' }) : ad);
  fireEvent.click(screen.getByRole('button', { name: 'Save choices' }));
  if (edit === 'analytics only') {
    expect(consent.canRequestGoogleAds()).toBe(true);
    const saved = JSON.parse(localStorage.getItem(key)!);
    expect(saved).toMatchObject({ advertising: false, analytics: true, useEuropeanAdConsent: true });
    expect(saved.advertisingConfirmedAt).toBeUndefined();
    expect(publisher()).toBe(tag); expect(frame.isConnected).toBe(true);
    document.cookie = '__gads=; Max-Age=0; path=/';
    cleanup();
    vi.resetModules();
    const nextVisit = await visit('CA');
    expect(nextVisit.getEffectiveConsent().analytics).toBe(true);
    expect(nextVisit.canRequestGoogleAds()).toBe(false);
  } else {
    expect(consent.canRequestGoogleAds()).toBe(false);
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ advertising: false, analytics: false });
    expect(publisher()).toBeNull(); expect(frame.isConnected).toBe(false);
    expect(document.cookie).not.toContain('__gads='); expect(Reflect.get(window, 'adsbygoogle').pauseAdRequests).toBe(1);
  }
});
