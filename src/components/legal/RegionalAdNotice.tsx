import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isPublicAdAddress } from '@/components/ads/publicAdEligibility';
import { requiresRegionalAdNotice } from '@/lib/advertisingRegion';
import { CONSENT_EFFECTIVE_CHANGED_EVENT, openConsentChoices } from '@/lib/consentPreferences';

export function RegionalAdNotice() {
  const { pathname, search, hash } = useLocation();
  const [show, setShow] = useState(requiresRegionalAdNotice);
  const visible = show && isPublicAdAddress(pathname, search, hash);
  useEffect(() => {
    const sync = () => setShow(requiresRegionalAdNotice());
    window.addEventListener('dukb-ad-region-ready', sync);
    window.addEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, sync);
    sync();
    return () => {
      window.removeEventListener('dukb-ad-region-ready', sync);
      window.removeEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, sync);
    };
  }, []);
  useEffect(() => {
    // Publisher placement checks can run before the country notice is in the DOM.
    if (visible) window.dispatchEvent(new Event(CONSENT_EFFECTIVE_CHANGED_EVENT));
  }, [visible]);
  if (!visible) return null;

  return <p data-site-chrome="" data-regional-ad-notice="" className="mx-auto max-w-5xl px-4 py-1 text-center text-xs text-muted-foreground">
    Google uses cookies to deliver ads, limit repeats and measure them.{' '}
    <button type="button" onClick={event => openConsentChoices(event.currentTarget)} className="inline-flex min-h-6 items-center underline">Cookie choices</button>{' '}
    <Link to="/privacy" data-google-vignette="false" className="inline-flex min-h-6 items-center underline">Privacy details</Link>
  </p>;
}
