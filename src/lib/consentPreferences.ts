import { getAdvertisingRegion, hasRegionalAdDefault, hasRegionalAnalyticsDefault, regionalLookupFailed, regionalLookupPending } from '@/lib/advertisingRegion';
import { hasEuropeanAdConsent, hasEuropeanPersonalizationConsent } from '@/lib/europeanAdConsent';
import { getStorageTrouble, safeLocalStorage, settlePendingSaves } from '@/lib/safeStorage';

export const CONSENT_KEY = 'cookie-consent-v2';
export const AD_PERSONALIZATION_KEY = 'dukb-ad-personalization-v1';
export const CONSENT_CHANGED_EVENT = 'dukb-consent-changed';
export const CONSENT_OPEN_EVENT = 'dukb-consent-open';
export const CONSENT_EFFECTIVE_CHANGED_EVENT = 'dukb-consent-effective-changed';
export const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
export const AD_CONFIRMATION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const ANALYTICS_READY: boolean = true;

export interface ConsentPreferences {
  version: 2;
  advertising: boolean;
  analytics: boolean;
  updatedAt: number;
  advertisingConfirmedAt?: number;
  useAdvertisingDefault?: true;
  useAnalyticsDefault?: true;
  useEuropeanAdConsent?: true;
}
export interface ConsentPurposes { advertising: boolean; analytics: boolean }
let pendingWithdrawal: ConsentPurposes = { advertising: false, analytics: false };

// Latched for this document. A component remount must not resume vendor code.
export function setPendingConsentWithdrawal(purposes: ConsentPurposes): void {
  pendingWithdrawal = {
    advertising: pendingWithdrawal.advertising || purposes.advertising,
    analytics: pendingWithdrawal.analytics || purposes.analytics,
  };
}

export function getPendingConsentWithdrawal(): ConsentPurposes {
  return { ...pendingWithdrawal };
}

function storedPreferences(raw: string | null, now = Date.now()): ConsentPreferences | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 2 || typeof value.advertising !== 'boolean'
      || typeof value.analytics !== 'boolean' || typeof value.updatedAt !== 'number'
      || !Number.isFinite(value.updatedAt) || value.updatedAt < 0 || value.updatedAt > now) return null;
    const at = value.advertisingConfirmedAt;
    return { version: 2, advertising: value.advertising,
      analytics: value.analytics && value.analyticsOptIn === 1 && now - value.updatedAt < CONSENT_MAX_AGE_MS,
      updatedAt: value.updatedAt, ...(Number.isFinite(at) && at >= 0 && at <= now && { advertisingConfirmedAt: at }),
      ...(value.useAdvertisingDefault === true && !value.advertising && at === undefined && { useAdvertisingDefault: true as const }),
      ...(value.useEuropeanAdConsent === true && !value.advertising && at === undefined && { useEuropeanAdConsent: true as const }),
      ...(value.useAnalyticsDefault === true && !value.analytics && value.analyticsOptIn === undefined && { useAnalyticsDefault: true as const }) };
  } catch { return null; }
}

function currentAdChoice(value: ConsentPreferences, now: number): boolean {
  return value.advertising
    ? value.advertisingConfirmedAt !== undefined && now - value.advertisingConfirmedAt < AD_CONFIRMATION_MAX_AGE_MS
    : now - (value.advertisingConfirmedAt ?? value.updatedAt) < CONSENT_MAX_AGE_MS;
}

function currentPreferences(value: ConsentPreferences | null, now: number): ConsentPreferences | null {
  if (!value) return null;
  const current = currentAdChoice(value, now);
  if (!current && now - value.updatedAt >= CONSENT_MAX_AGE_MS) return null;
  return { ...value, advertising: value.advertising && current };
}

export function parseConsentPreferences(raw: string | null, now = Date.now()): ConsentPreferences | null {
  return currentPreferences(storedPreferences(raw, now), now);
}

export function readConsentPreferences(): ConsentPreferences | null {
  try { return parseConsentPreferences(safeLocalStorage.getItem(CONSENT_KEY)); }
  catch { return null; }
}

export function isGlobalPrivacyControlEnabled(): boolean {
  try { return Reflect.get(navigator, 'globalPrivacyControl') === true; }
  catch { return false; }
}

export function needsAdvertisingRegion(): boolean {
  if (isGlobalPrivacyControlEnabled() || safeLocalStorage.getItem('cookie-consent') === 'essential') return false;
  const saved = storedPreferences(safeLocalStorage.getItem(CONSENT_KEY));
  return !saved || saved.advertising || saved.useAdvertisingDefault === true || saved.useEuropeanAdConsent === true || saved.useAnalyticsDefault === true || !currentAdChoice(saved, Date.now());
}

export function usesEuropeanAdChoice(): boolean {
  if (getAdvertisingRegion() !== 'europe') return false;
  const legacy = safeLocalStorage.getItem('cookie-consent');
  if (legacy !== null && legacy !== 'accepted') return false;
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const saved = storedPreferences(raw);
  return raw === null || saved?.useEuropeanAdConsent === true || saved?.useAdvertisingDefault === true;
}

export function mayUseRegionalDefault(): boolean {
  if (pendingWithdrawal.advertising || isGlobalPrivacyControlEnabled() || getStorageTrouble() !== null) return false;
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const legacy = safeLocalStorage.getItem('cookie-consent');
  const saved = storedPreferences(raw);
  return (legacy === null || legacy === 'accepted') &&
    (raw === null || saved?.advertising === true || saved?.useAdvertisingDefault === true || usesEuropeanAdChoice());
}

function analyticsUndecided(raw: string | null, stored: ConsentPreferences | null, legacy = safeLocalStorage.getItem('cookie-consent')): boolean {
  return (raw === null || stored?.useAnalyticsDefault === true) &&
    legacy === null && getStorageTrouble() === null;
}

// A pending country check must neither start GA nor erase a returning visitor's cookie.
export function mayUseRegionalAnalyticsDefault(): boolean {
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  return !pendingWithdrawal.analytics && !isGlobalPrivacyControlEnabled() && analyticsUndecided(raw, storedPreferences(raw));
}

export function consentPrompt(): 'choices' | 'renew' | null {
  if (isGlobalPrivacyControlEnabled() || safeLocalStorage.getItem('cookie-consent') === 'essential') return null;
  // The footer offers a voluntary choice in countries where services stay off by default.
  if (getAdvertisingRegion() === 'opt-in' || regionalLookupFailed()) return null;
  if (getStorageTrouble() === null && (hasRegionalAdDefault() || regionalLookupPending())) return null;
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const value = storedPreferences(raw);
  if (usesEuropeanAdChoice()) return null;
  if (value && currentAdChoice(value, Date.now())) return null;
  return value?.advertising || (raw === null && safeLocalStorage.getItem('cookie-consent') === 'accepted') ? 'renew' : 'choices';
}

export function getEffectiveConsent(): ConsentPurposes {
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const stored = storedPreferences(raw);
  const value = currentPreferences(stored, Date.now());
  const legacy = safeLocalStorage.getItem('cookie-consent');
  const gpc = isGlobalPrivacyControlEnabled();
  const regionalAnalytics = hasRegionalAnalyticsDefault() && analyticsUndecided(raw, stored, legacy);
  return {
    advertising: !pendingWithdrawal.advertising && !gpc && legacy !== 'essential' && (value?.advertising === true || (hasRegionalAdDefault() && mayUseRegionalDefault())),
    analytics: !pendingWithdrawal.analytics && !gpc && legacy !== 'essential' && ANALYTICS_READY && (value?.analytics === true || regionalAnalytics),
  };
}

export function canRequestGoogleAds(): boolean {
  if (!mayUseRegionalDefault()) return false;
  if (hasRegionalAdDefault() || getAdvertisingRegion() === 'opt-in') return getEffectiveConsent().advertising;
  if (getAdvertisingRegion() !== 'europe' || !hasEuropeanAdConsent()) return false;
  // A new visitor can give Google its own decision. A saved site choice still applies.
  return getEffectiveConsent().advertising || usesEuropeanAdChoice();
}

export function adPersonalizationDeadline(): number | null {
  try {
    const value = JSON.parse(safeLocalStorage.getItem(AD_PERSONALIZATION_KEY) ?? 'null');
    const now = Date.now();
    if (value?.allowed !== true || !Number.isFinite(value.updatedAt) || value.updatedAt < 0 || value.updatedAt > now) return null;
    const expires = value.updatedAt + AD_CONFIRMATION_MAX_AGE_MS;
    return expires > now ? expires : null;
  } catch { return null; }
}

export function canPersonalizeGoogleAds(): boolean {
  return adPersonalizationDeadline() !== null && canRequestGoogleAds() &&
    (getAdvertisingRegion() !== 'europe' || hasEuropeanPersonalizationConsent());
}

export function saveAdPersonalizationChoice(allowed: boolean, notify = true): void {
  safeLocalStorage.removeItem(AD_PERSONALIZATION_KEY);
  if (allowed && !isGlobalPrivacyControlEnabled()) {
    safeLocalStorage.setItem(AD_PERSONALIZATION_KEY, JSON.stringify({ allowed: true, updatedAt: Date.now() }));
  }
  if (notify) window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

export function migrateConsentPreferences(): 'accepted' | 'essential' | null {
  const legacy = safeLocalStorage.getItem('cookie-consent');
  if (legacy === 'essential') {
    saveAdPersonalizationChoice(false, false);
    safeLocalStorage.setItem(CONSENT_KEY, JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
  }
  // Never turn the old bundled grant into permission for separate purposes.
  if ((legacy === 'essential' || legacy === 'accepted') && safeLocalStorage.getItem(CONSENT_KEY) !== null) safeLocalStorage.removeItem('cookie-consent');
  return legacy === 'accepted' || legacy === 'essential' ? legacy : null;
}

function writeConsentPreferences(purposes: ConsentPurposes, analyticsUpdatedAt = Date.now(),
  follow?: 'regional-analytics' | 'european-ad-consent'): ConsentPreferences {
  const next: ConsentPreferences = {
    version: 2,
    advertising: !pendingWithdrawal.advertising && purposes.advertising && !isGlobalPrivacyControlEnabled(),
    analytics: !pendingWithdrawal.analytics && !isGlobalPrivacyControlEnabled() && ANALYTICS_READY && purposes.analytics,
    updatedAt: analyticsUpdatedAt,
    ...(follow === 'european-ad-consent' && !pendingWithdrawal.advertising && !isGlobalPrivacyControlEnabled()
      ? { useEuropeanAdConsent: true as const } : { advertisingConfirmedAt: Date.now() }),
    ...(follow === 'regional-analytics' && !pendingWithdrawal.analytics && !isGlobalPrivacyControlEnabled() && { useAnalyticsDefault: true as const }),
  };
  persistConsentPreferences(next);
  return next;
}

function persistConsentPreferences(next: ConsentPreferences): void {
  // Removing the previous choice first frees space and prevents a durable old
  // grant surviving a replacement refused by a full store. The existing seam
  // still keeps the new explicit choice for this visit if storage is blocked.
  safeLocalStorage.removeItem(CONSENT_KEY);
  safeLocalStorage.setItem(CONSENT_KEY, JSON.stringify(next.analytics ? { ...next, analyticsOptIn: 1 } : next));
  safeLocalStorage.removeItem('cookie-consent');
}

export function saveConsentPreferences(purposes: ConsentPurposes): ConsentPreferences {
  if (!purposes.advertising) saveAdPersonalizationChoice(false, false);
  const next = writeConsentPreferences(purposes);
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
  return next;
}

export function saveAdvertisingChoice(advertising: boolean): void {
  if (!advertising) saveAdPersonalizationChoice(false, false);
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const previous = storedPreferences(raw);
  // An advertising-only edit cannot turn a preselected US default into a worldwide grant.
  const keepRegionalAnalytics = analyticsUndecided(raw, previous);
  writeConsentPreferences({ advertising, analytics: previous?.analytics ?? false }, previous?.updatedAt, keepRegionalAnalytics ? 'regional-analytics' : undefined);
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

export function saveAnalyticsWithEuropeanAdChoice(analytics: boolean): void {
  // Editing analytics must not convert Google's regional answer into a site-wide advertising grant.
  writeConsentPreferences({ advertising: false, analytics }, Date.now(), 'european-ad-consent');
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

export function saveAnalyticsChoice(allowAnalytics: boolean): void {
  const raw = safeLocalStorage.getItem(CONSENT_KEY);
  const previous = storedPreferences(raw);
  const now = Date.now();
  const gpc = isGlobalPrivacyControlEnabled();
  const preserveAdChoice = !gpc && !pendingWithdrawal.advertising;
  const next: ConsentPreferences = {
    version: 2, advertising: !gpc && !pendingWithdrawal.advertising && !!previous?.advertising,
    analytics: !gpc && !pendingWithdrawal.analytics && ANALYTICS_READY && allowAnalytics,
    updatedAt: now,
  };
  if (preserveAdChoice && previous?.useEuropeanAdConsent) {
    next.useEuropeanAdConsent = true;
  } else if (preserveAdChoice && (previous?.useAdvertisingDefault || (raw === null && safeLocalStorage.getItem('cookie-consent') === null))) {
    next.useAdvertisingDefault = true;
  } else if (!next.advertising || previous?.advertisingConfirmedAt !== undefined) {
    next.advertisingConfirmedAt = previous?.advertisingConfirmedAt ?? previous?.updatedAt ?? now;
  }
  persistConsentPreferences(next);
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

export function enforceGlobalPrivacyControl(): void {
  if (!isGlobalPrivacyControlEnabled()) return;
  if (safeLocalStorage.getItem(AD_PERSONALIZATION_KEY) !== null) saveAdPersonalizationChoice(false, false);
  const saved = storedPreferences(safeLocalStorage.getItem(CONSENT_KEY));
  if (saved?.advertising || saved?.analytics || saved?.useEuropeanAdConsent || saved?.useAdvertisingDefault) {
    writeConsentPreferences({ advertising: false, analytics: false }, saved.updatedAt);
  }
}

export function synchronizeConsentStorageEvent(event: StorageEvent): void {
  const keys = event.key === null ? [CONSENT_KEY, 'cookie-consent', AD_PERSONALIZATION_KEY] : [event.key];
  for (const key of keys) {
    if (key !== CONSENT_KEY && key !== 'cookie-consent' && key !== AD_PERSONALIZATION_KEY) continue;
    let latest = event.newValue;
    try { if (getStorageTrouble() !== 'blocked') latest = window.localStorage.getItem(key); }
    catch { /* An unreadable store uses the incoming denial or choice for this visit. */ }
    // Replace only the consent overlay, including a stale kept grant. Never
    // clear safeStorage or touch another game's refused save.
    if (latest === null) safeLocalStorage.removeItem(key);
    else safeLocalStorage.setItem(key, latest);
  }
}
export function canReloadAfterWithdrawal(revoked: ConsentPurposes): boolean {
  if (!settlePendingSaves()) return false;
  if (getStorageTrouble() === 'blocked') return false;
  try {
    // A full store's safe seam can shadow a refused removal or write. Only the
    // actual browser record tells us what the next template would receive.
    const raw = window.localStorage.getItem(CONSENT_KEY);
    const durable = parseConsentPreferences(raw);
    if (revoked.advertising && hasRegionalAdDefault() && !isGlobalPrivacyControlEnabled() &&
      (raw === null || storedPreferences(raw)?.advertising || storedPreferences(raw)?.useAdvertisingDefault)) return false;
    if (revoked.analytics && hasRegionalAnalyticsDefault() && !isGlobalPrivacyControlEnabled() &&
      (raw === null || storedPreferences(raw)?.useAnalyticsDefault === true) && window.localStorage.getItem('cookie-consent') === null) return false;
    return !durable || ((!revoked.advertising || !durable.advertising)
      && (!revoked.analytics || !ANALYTICS_READY || !durable.analytics));
  } catch { return false; }
}

export function openConsentChoices(opener?: HTMLElement): void {
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT, { detail: { opener } }));
}
