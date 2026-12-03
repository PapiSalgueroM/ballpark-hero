// Google's certified CMP is 300. Google Advertising Products is vendor 755.
// Only the provider creates, stores and renews its TCF record.
const googleVendor = 755;
export const EUROPEAN_AD_DECISION_CHANGED = 'dukb-european-ad-decision';
type Flags = Record<number, boolean>;
type LegalBases = { consents?: Flags; legitimateInterests?: Flags };
interface TCData {
  gdprApplies?: boolean;
  cmpId?: number;
  cmpStatus?: string;
  eventStatus?: string;
  tcString?: string;
  isServiceSpecific?: boolean;
  purpose?: LegalBases;
  vendor?: LegalBases;
  publisher?: { restrictions?: Record<number, Record<number, number>> };
}
interface ConsentWindow extends Window {
  googlefc?: { callbackQueue?: { push: (entry: { CONSENT_API_READY: () => void }) => unknown } };
  __tcfapi?: (command: 'addEventListener', version: 2, callback: (data: TCData | null, success: boolean) => void) => void;
}
let watching = false;
let permitted = false;
let personalized = false;
export const hasEuropeanAdConsent = () => permitted;
/** Google's own CMP answer for personalized ads: purposes 3 and 4 by consent, on top of the basic grant. */
export const hasEuropeanPersonalizedAdConsent = () => permitted && personalized;

export function allowsNonPersonalizedAds(data: TCData): boolean {
  if (data.cmpId !== 300 || data.gdprApplies !== true || data.isServiceSpecific !== true || data.cmpStatus !== 'loaded'
    || (data.eventStatus !== 'tcloaded' && data.eventStatus !== 'useractioncomplete')
    || !data.tcString || !/^C[A-Za-z0-9_-]{35,}(?:\.[A-Za-z0-9_-]+)*$/.test(data.tcString)) return false;
  const restriction = (purpose: number) => data.publisher?.restrictions?.[purpose]?.[googleVendor];
  if (data.purpose?.consents?.[1] !== true || data.vendor?.consents?.[googleVendor] !== true
    || (restriction(1) !== undefined && restriction(1) !== 1)) return false;
  return [2, 7, 9, 10].every(purpose => {
    const required = restriction(purpose);
    if (required === 1) return data.purpose?.consents?.[purpose] === true;
    return (required === undefined || required === 2) && data.purpose?.legitimateInterests?.[purpose] === true
      && data.vendor?.legitimateInterests?.[googleVendor] === true;
  });
}

export function allowsPersonalizedAds(data: TCData): boolean {
  if (!allowsNonPersonalizedAds(data)) return false;
  return [3, 4].every(purpose => {
    const required = data.publisher?.restrictions?.[purpose]?.[googleVendor];
    return required !== 0 && required !== 2 && data.purpose?.consents?.[purpose] === true;
  });
}

export function watchEuropeanAdConsent(): void {
  if (watching) return;
  watching = true;
  const provider = window as ConsentWindow;
  const subscribe = () => {
    if (typeof provider.__tcfapi !== 'function') return;
    try {
      provider.__tcfapi('addEventListener', 2, (data, success) => {
        const allowed = success === true && !!data && allowsNonPersonalizedAds(data);
        const personal = allowed && !!data && allowsPersonalizedAds(data);
        if (allowed === permitted && personal === personalized) return;
        permitted = allowed;
        personalized = personal;
        window.dispatchEvent(new Event(EUROPEAN_AD_DECISION_CHANGED));
      });
    } catch { /* The publisher remains off without a provider decision. */ }
  };
  if (typeof provider.__tcfapi === 'function') subscribe();
  else {
    // This official readiness queue has no network side effects of its own.
    const fc = provider.googlefc ??= {};
    try { (fc.callbackQueue ??= []).push({ CONSENT_API_READY: subscribe }); }
    catch { /* An unavailable CMP leaves advertising off. */ }
  }
}
