import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { canRequestGoogleAds, CONSENT_CHANGED_EVENT, CONSENT_EFFECTIVE_CHANGED_EVENT } from '@/lib/consentPreferences';
import { normalizeRoutePath } from '@/lib/routePath';
import { CLUB_MANAGER_ACTIVE_RESUME_QUERY } from '@/lib/clubManagerSaveKeys';
import { AD_BLOCKING_MODAL, AD_SCREEN_MARKERS, FOOTER_AD_REQUESTED, hasBlockingAdModal, isPublicAdAddress, isPublicAdContent, isPublicAdDocument } from './publicAdEligibility';

export function usePublicAdEligibility(mediaQuery: string, onPublicVisit?: () => void): boolean {
  const { pathname, search, hash } = useLocation();
  const path = normalizeRoutePath(pathname);
  const publicAddress = isPublicAdAddress(path, search, hash);
  // Public campaign tags and browsing filters belong to the same page visit.
  const address = search === CLUB_MANAGER_ACTIVE_RESUME_QUERY ? path + search : path;
  const [allowedAddress, setAllowedAddress] = useState<string | null>(null);
  const visit = useRef({ hadHomeSlot: false, issuedFooter: false, retired: false });
  useLayoutEffect(() => { visit.current = { hadHomeSlot: false, issuedFooter: false, retired: false }; }, [path]);

  useLayoutEffect(() => {
    if (!publicAddress) {
      setAllowedAddress(null);
      return;
    }
    const media = window.matchMedia(mediaQuery);
    const markers = AD_SCREEN_MARKERS + ',' + AD_BLOCKING_MODAL;
    let hasModalNodes = false;
    let watchHomeSlot = false;
    const rememberHomeSlot = () => {
      if (watchHomeSlot && document.querySelector('[data-dukb-manual-ad]')) {
        visit.current.hadHomeSlot = true;
        watchHomeSlot = false;
      }
    };
    const recordFooter = () => { visit.current.issuedFooter = true; };
    const check = () => {
      const advertising = canRequestGoogleAds();
      watchHomeSlot = path === '/' && advertising && !visit.current.hadHomeSlot;
      rememberHomeSlot();
      hasModalNodes = !!document.querySelector(AD_BLOCKING_MODAL);
      const modal = hasModalNodes && hasBlockingAdModal();
      if ((modal && visit.current.issuedFooter) ||
          (visit.current.hadHomeSlot && document.querySelector('[data-home-search-active]'))) visit.current.retired = true;
      if (onPublicVisit && !visit.current.retired && isPublicAdContent()) onPublicVisit();
      const allowed = !modal && !visit.current.retired && advertising && isPublicAdDocument();
      setAllowedAddress(allowed && media.matches ? address : null);
    };
    const head = new MutationObserver(check);
    head.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'content', 'name', 'rel'] });
    const screen = new MutationObserver(records => {
      // Preserve the first allocation even if the publisher later reports it unfilled.
      rememberHomeSlot();
      for (const record of records) {
        const attributeChanged = record.type === 'attributes' && record.target instanceof Element &&
          (record.attributeName === 'data-home-search-active' || record.attributeName === 'aria-modal' || record.attributeName === 'role' ||
            (hasModalNodes && (record.target.matches(AD_BLOCKING_MODAL) || !!record.target.querySelector(AD_BLOCKING_MODAL))));
        if (attributeChanged || [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches(markers) || node.querySelector(markers)))) {
          // Remove covered units before the browser paints the new backdrop.
          if (hasBlockingAdModal()) flushSync(check);
          else check();
          break;
        }
      }
    });
    screen.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-home-search-active', 'aria-modal', 'aria-hidden', 'hidden', 'style', 'class', 'role'] });
    if (onPublicVisit) window.addEventListener(FOOTER_AD_REQUESTED, recordFooter);
    media.addEventListener('change', check);
    window.addEventListener(CONSENT_CHANGED_EVENT, check);
    window.addEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, check);
    check();
    return () => {
      head.disconnect();
      screen.disconnect();
      if (onPublicVisit) window.removeEventListener(FOOTER_AD_REQUESTED, recordFooter);
      media.removeEventListener('change', check);
      window.removeEventListener(CONSENT_CHANGED_EVENT, check);
      window.removeEventListener(CONSENT_EFFECTIVE_CHANGED_EVENT, check);
    };
  }, [address, path, publicAddress, mediaQuery, onPublicVisit]);

  return publicAddress && allowedAddress === address;
}
