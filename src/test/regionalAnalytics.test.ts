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
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
});

it('honors GPC over regional eligibility and an existing express grant', async () => {
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
  const consent = await resolve(trace('US'));
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  localStorage.setItem(key, saved(true));
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  consent.enforceGlobalPrivacyControl();
  expect(consent.readConsentPreferences()?.analytics).toBe(false);
});

it('requires a durable refusal before reloading a withdrawal from default US analytics', async () => {
  const consent = await resolve(trace('US'));
  const revoked = { advertising: false, analytics: true };
  consent.setPendingConsentWithdrawal(revoked);
  expect(consent.getEffectiveConsent().analytics).toBe(false);
  expect(consent.canReloadAfterWithdrawal(revoked)).toBe(false);
  consent.saveConsentPreferences({ advertising: false, analytics: false });
  expect(consent.canReloadAfterWithdrawal(revoked)).toBe(true);
});
