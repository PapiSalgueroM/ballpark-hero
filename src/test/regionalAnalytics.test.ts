// @vitest-environment-options {"url":"https://douknowball.com/"}
import { afterEach, expect, it, vi } from 'vitest';

const trace = (code: string) => 'h=douknowball.com\nloc=' + code + '\n';
const key = 'cookie-consent-v2';
const saved = (analytics: boolean, updatedAt = Date.now()) =>
  JSON.stringify({ version: 2, analytics, analyticsOptIn: 1, advertising: false, updatedAt });

async function resolve(traceBody: string) {
  vi.resetModules();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(traceBody, { headers: { 'content-type': 'text/plain' } })));
  const consent = await import('@/lib/consentPreferences');
  const region = await import('@/lib/advertisingRegion');
  expect(region.hasRegionalAnalyticsDefault()).toBe(false);
  await region.resolveAdvertisingRegion();
  return consent;
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'globalPrivacyControl');
  document.querySelectorAll('script[src*="googletagmanager"]').forEach(script => script.remove());
  Reflect.deleteProperty(window, 'dukbGaLayer');
  history.replaceState(null, '', '/');
});

it.each(['DE', 'GB', 'CH', 'NO', 'UA', 'CA', 'BR', 'AU', 'JP', 'XX'])('requires an explicit analytics choice in %s', async code => {
  const consent = await resolve(trace(code));
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  consent.saveConsentPreferences({ advertising: false, analytics: true });
  expect(consent.getEffectiveConsent().analytics).toBe(true);
});

it.each([trace('US') + 'loc=CA', trace('US').replace('douknowball.com', 'example.com'), ''])('rejects an ambiguous or unusable trace', async body => {
  expect((await resolve(body)).getEffectiveConsent().analytics).toBe(false);
});

it('sends a single sanitized GA4 view per eligible US navigation, without writing an affirmative choice', async () => {
  const consent = await resolve(trace('US'));
  expect(consent.getEffectiveConsent().analytics).toBe(true);
  expect(localStorage.getItem(key)).toBeNull();
  const { loadAnalytics } = await import('@/lib/consentedScripts');
  loadAnalytics(); loadAnalytics();
  const tags = document.querySelectorAll('script[src*="googletagmanager"]');
  expect(tags).toHaveLength(1);
  tags[0].dispatchEvent(new Event('load'));
  for (const path of ['/soccer-career?utm_source=sample#panel', '/soccer-career/', '/?code=private', '/auth', '/']) {
    history.pushState(null, '', path);
    loadAnalytics();
  }
  const views = window.dukbGaLayer!.map(command => Array.from(command as ArrayLike<unknown>))
    .filter(([type, name]) => type === 'event' && name === 'page_view').map(command => command[2]);
  expect(views).toEqual(['/', '/soccer-career', '/'].map(path => ({
    page_location: location.origin + path, page_title: path === '/' ? 'DoUKnowBall' : 'Soccer Career',
    page_referrer: '', send_to: 'G-KZQK2G68YC',
  })));
});

it.each([
  [key, saved(false)], [key, saved(false, 0)], [key, saved(true, 0)], [key, '{}'], [key, 'invalid'],
  ['cookie-consent', 'essential'], ['cookie-consent', 'accepted'], ['cookie-consent', 'unfamiliar'],
])('keeps a previous or unreadable choice off in the US', async (storedKey, raw) => {
  localStorage.setItem(storedKey, raw);
  const consent = await resolve(trace('US'));
  consent.migrateConsentPreferences();
  expect(consent.mayUseRegionalAnalyticsDefault()).toBe(false);
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
});

it('honors GPC over regional eligibility and an existing express grant', async () => {
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
  const consent = await resolve(trace('US'));
  expect(consent.mayUseRegionalAnalyticsDefault()).toBe(false);
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  localStorage.setItem(key, saved(true));
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  consent.enforceGlobalPrivacyControl();
  expect(consent.readConsentPreferences()?.analytics).toBe(false);
});

it('keeps an advertising-only choice regional after a US visit, including a trip to Europe and back', async () => {
  let consent = await resolve(trace('US'));
  consent.saveAdvertisingChoice(false);
  const record = JSON.parse(localStorage.getItem(key)!);
  expect(consent.mayUseRegionalAnalyticsDefault()).toBe(true);
  expect(record).toMatchObject({ analytics: false, advertising: false, useAnalyticsDefault: true });
  expect(record).not.toHaveProperty('analyticsOptIn');
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: true });
  expect(consent.needsAdvertisingRegion()).toBe(true);
  consent = await resolve(trace('DE'));
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: false });
  consent = await resolve(trace('US'));
  expect(consent.getEffectiveConsent()).toEqual({ advertising: false, analytics: true });
  consent.saveConsentPreferences({ analytics: false, advertising: false });
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  expect(JSON.parse(localStorage.getItem(key)!)).not.toHaveProperty('useAnalyticsDefault');
});

it.each([false, true])('requires a durable refusal before reloading a withdrawal, including after an ad-only edit (%s)', async adOnly => {
  const consent = await resolve(trace('US'));
  if (adOnly) consent.saveAdvertisingChoice(false);
  const revoked = { advertising: false, analytics: true };
  consent.setPendingConsentWithdrawal(revoked);
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  expect(consent.canReloadAfterWithdrawal(revoked)).toBe(false);
  consent.saveConsentPreferences({ advertising: false, analytics: false });
  expect(consent.canReloadAfterWithdrawal(revoked)).toBe(true);
});

it.each([
  { analytics: false, analyticsOptIn: 1 }, { analytics: true }, { analytics: false, version: 3 },
])('rejects an inconsistent or unrecognized regional marker', async extra => {
  localStorage.setItem(key, JSON.stringify({
    version: 2, advertising: false, updatedAt: Date.now(), useAnalyticsDefault: true, ...extra,
  }));
  expect((await resolve(trace('US'))).getEffectiveConsent().analytics).toBe(false);
});
