import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { canRequestGoogleAds, CONSENT_CHANGED_EVENT, CONSENT_EFFECTIVE_CHANGED_EVENT } from '@/lib/consentPreferences';
import { normalizeRoutePath } from '@/lib/routePath';
import { AD_SCREEN_MARKERS, isPublicAdAddress, isPublicAdContent, isPublicAdDocument } from './publicAdEligibility';

export function usePublicAdEligibility(mediaQuery: string, onPublicVisit?: () => void): boolean {
  const { pathname, search, hash } = useLocation();
  const path = normalizeRoutePath(pathname);
  const publicAddress = isPublicAdAddress(path, search, hash);
  const address = path + search;
  const [allowedAddress, setAllowedAddress] = useState<string | null>(null);
  const visit = useRef({ hadSlot: false, retired: false });
  useLayoutEffect(() => { visit.current = { hadSlot: false, retired: false }; }, [path]);

  useLayoutEffect(() => {
    if (!publicAddress) {
      setAllowedAddress(null);
      return;
    }
    const media = window.matchMedia(mediaQuery);
    const retireOn = path === '/' ? '[data-home-search-active]' :
      path === '/nba-my-career' && onPublicVisit ? '[data-rotation-camp-dialog]' : null;
    const slotSelector = path === '/nba-my-career' ? '[data-dukb-manual-ad="public-footer"]' : '[data-dukb-manual-ad]';
    let watchSlot = false;
    const rememberSlot = () => {
      if (watchSlot && document.querySelector(slotSelector)) {
        visit.current.hadSlot = true;
        watchSlot = false;
      }
    };
    const check = () => {
      const advertising = canRequestGoogleAds();
      watchSlot = !!retireOn && advertising && !visit.current.hadSlot;
      rememberSlot();
      if (retireOn && visit.current.hadSlot && document.querySelector(retireOn)) visit.current.retired = true;
      if (onPublicVisit && !visit.current.retired && isPublicAdContent()) onPublicVisit();
      const allowed = !visit.current.retired && advertising && isPublicAdDocument();
      setAllowedAddress(allowed && media.matches ? address : null);
    };
    const head = new MutationObserver(check);
    head.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'content', 'name', 'rel'] });
    const screen = new MutationObserver(records => {
      // Preserve the first allocation even if the publisher later reports it unfilled.
      rememberSlot();
      for (const record of records) {
        if (record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches(AD_SCREEN_MARKERS) || node.querySelector(AD_SCREEN_MARKERS)))) {
          check();
          break;
        }
      }
    });
    screen.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-home-search-active'] });
    media.addEventListener('change', check);
    window.addEventListener(CONSENT_CHANGED_EVENT, check);
    window.addEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, check);
    check();
    return () => {
      head.disconnect();
      screen.disconnect();
      media.removeEventListener('change', check);
      window.removeEventListener(CONSENT_CHANGED_EVENT, check);
      window.removeEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, check);
    };
  }, [address, path, publicAddress, mediaQuery, onPublicVisit]);

  return publicAddress && allowedAddress === address;
}
