import { useState, useEffect, useRef } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { AD_SCREEN_MARKERS, isPublicAdDocument } from '@/components/ads/publicAdEligibility';
import { getAdvertisingRegion, hasRegionalAdDefault, hasRegionalAnalyticsDefault, regionalAdDefaultDeadline, regionalLookupFailed, regionalLookupPending, resolveAdvertisingRegion } from '@/lib/advertisingRegion';
import { EUROPEAN_AD_DECISION_CHANGED } from '@/lib/europeanAdConsent';
import { GoogleAdConsentReview } from '@/components/GoogleAdConsentReview';
import { loadConsentedScripts, pausePublisherForRegion, publisherWaitingForRegion, stopRevokedServices, syncPublisherPersonalization } from '@/lib/consentedScripts';
import {
  AD_CONFIRMATION_MAX_AGE_MS, AD_PERSONALIZATION_KEY, ANALYTICS_READY, CONSENT_CHANGED_EVENT, CONSENT_EFFECTIVE_CHANGED_EVENT, CONSENT_KEY, CONSENT_MAX_AGE_MS, CONSENT_OPEN_EVENT,
  canReloadAfterWithdrawal, canRequestGoogleAds, enforceGlobalPrivacyControl, getEffectiveConsent, getPendingConsentWithdrawal, isGlobalPrivacyControlEnabled,
  adPersonalizationDeadline, consentPrompt, mayUseRegionalAnalyticsDefault, mayUseRegionalDefault, migrateConsentPreferences, needsAdvertisingRegion, readConsentPreferences, saveAdPersonalizationChoice, saveAdvertisingChoice, saveAnalyticsChoice, saveAnalyticsWithEuropeanAdChoice, saveConsentPreferences, setPendingConsentWithdrawal, synchronizeConsentStorageEvent, usesEuropeanAdChoice,
  type ConsentPurposes,
} from '@/lib/consentPreferences';
import { probeStorageWrites } from '@/lib/safeStorage';
import { ADVERTISING_ONLY_INTRO, COOKIE_CHOICE_DURATION, COOKIE_CHOICE_INTRO } from '@/lib/cookieChoiceCopy';

export function CookieConsent({ inline = false, compactInitial = false, waitForRulesHost = false }: {
  inline?: boolean; compactInitial?: boolean; waitForRulesHost?: boolean;
}) {
  const [preferences, setPreferences] = useState(readConsentPreferences);
  const [prompt, setPrompt] = useState(consentPrompt);
  const [requested, setVisible] = useState(() => inline && prompt !== null);
  const { pathname, search, hash } = useLocation();
  const [eligible, setEligible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [helpTarget, setHelpTarget] = useState<HTMLElement | null>(null);
  const [advertising, setAdvertising] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [personalization, setPersonalization] = useState(false);
  const [gpc, setGpc] = useState(isGlobalPrivacyControlEnabled);
  const [pendingReload, setPendingReload] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const explicitlyOpen = useRef(false);
  const advertisingEdited = useRef(false);
  const analyticsEdited = useRef(false);
  const personalizationEdited = useRef(false);
  const lastDelivery = useRef(canRequestGoogleAds());
  const lastEffective = useRef(getEffectiveConsent());
  const pendingRevoked = useRef<ConsentPurposes>(getPendingConsentWithdrawal());
  const renewal = prompt === 'renew' && !explicitlyOpen.current && !pendingReload;
  const visible = requested && (!renewal || (eligible && isPublicAdDocument()));

  useEffect(() => {
    if (!renewal) return;
    const check = () => setEligible(isPublicAdDocument());
    const markers = AD_SCREEN_MARKERS + ',link[rel="canonical"],meta[name="robots"]';
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof Element && (node.matches(markers) || node.querySelector(markers))))) check();
    });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['href', 'content', 'name', 'rel', 'id', 'data-home-search-active', 'data-cm-startup', 'data-cm-playing', 'data-cm-save-files', 'data-testid', 'data-dukb-set-aside'] });
    check();
    return () => observer.disconnect();
  }, [renewal, pathname, search, hash]);

  useEffect(() => {
    let expiryTimer = 0;
    let mounted = true;
    let resolving = false;
    let pendingAnalyticsCleanup = false;
    const reconcile = () => {
      window.clearTimeout(expiryTimer);
      migrateConsentPreferences();
      enforceGlobalPrivacyControl();
      if (!resolving && regionalLookupPending() && needsAdvertisingRegion() && probeStorageWrites() === null) {
        resolving = true;
        void resolveAdvertisingRegion().then(() => {
          if (mounted) {
            reconcile();
            window.dispatchEvent(new Event(CONSENT_EFFECTIVE_CHANGED_EVENT));
          }
        });
      }
      let next = getEffectiveConsent();
      if (pendingAnalyticsCleanup && (!regionalLookupPending() || !mayUseRegionalAnalyticsDefault() || probeStorageWrites() !== null)) {
        pendingAnalyticsCleanup = false;
        if (!next.analytics) stopRevokedServices({ advertising: false, analytics: true });
      }
      const saved = readConsentPreferences();
      const previous = lastEffective.current;
      const paused = publisherWaitingForRegion();
      // An expiring grant may continue under the regional default. Pause the current
      // publisher during that lookup so a returning visitor can stay in the game.
      if ((previous.advertising || paused) && !next.advertising && previous.analytics === next.analytics
        && regionalLookupPending() && mayUseRegionalDefault()) {
        pausePublisherForRegion();
        return;
      }
      const revoked = {
        advertising: ((previous.advertising || paused) && !next.advertising) || (lastDelivery.current && !mayUseRegionalDefault()),
        analytics: previous.analytics && !next.analytics,
      };

      pendingRevoked.current = {
        advertising: pendingRevoked.current.advertising || revoked.advertising,
        analytics: pendingRevoked.current.analytics || revoked.analytics,
      };
      setPendingConsentWithdrawal(pendingRevoked.current);
      next = getEffectiveConsent();
      syncPublisherPersonalization();
      lastEffective.current = next;
      lastDelivery.current = canRequestGoogleAds();
      if ((paused && next.advertising) || previous.advertising !== next.advertising || previous.analytics !== next.analytics) {
        window.dispatchEvent(new Event(CONSENT_EFFECTIVE_CHANGED_EVENT));
      }
      setGpc(isGlobalPrivacyControlEnabled());
      setPreferences(saved);
      const nextPrompt = consentPrompt();
      setPrompt(nextPrompt);
      setVisible(nextPrompt !== null || explicitlyOpen.current);
      if (!saved && !advertisingEdited.current) setAdvertising(next.advertising || lastDelivery.current);
      if (!analyticsEdited.current) setAnalytics(next.analytics);
      const personalizationExpires = adPersonalizationDeadline();
      if (!personalizationEdited.current) setPersonalization(personalizationExpires !== null);
      if (isGlobalPrivacyControlEnabled()) { setAdvertising(false); setAnalytics(false); }
      if (pendingRevoked.current.advertising || pendingRevoked.current.analytics) {
        setAdvertising(next.advertising);
        setAnalytics(next.analytics);
        stopRevokedServices(pendingRevoked.current, next);
        if (canReloadAfterWithdrawal(pendingRevoked.current)) {
          window.location.reload();
          return;
        }
        setPendingReload(true);
        setVisible(true);
      } else if (next.advertising || next.analytics) {
        loadConsentedScripts();
      }
      // Native timers cannot hold a 180-day delay. Recheck in bounded steps.
      const now = Date.now();
      const deadlines = personalizationExpires === null ? [] : [personalizationExpires];
      const regionalDeadline = regionalAdDefaultDeadline();
      if (regionalDeadline !== null) deadlines.push(regionalDeadline);
      if (saved) deadlines.push(saved.updatedAt + CONSENT_MAX_AGE_MS);
      if (saved?.advertisingConfirmedAt !== undefined) deadlines.push(saved.advertisingConfirmedAt + (saved.advertising ? AD_CONFIRMATION_MAX_AGE_MS : CONSENT_MAX_AGE_MS));
      const nextDeadline = Math.min(...deadlines.filter(at => at > now));
      if (Number.isFinite(nextDeadline)) expiryTimer = window.setTimeout(reconcile, Math.min(2147483647, Math.max(50, nextDeadline - now)));
    };
    const legacy = migrateConsentPreferences();
    // Old analytics cookies/code can survive a previous release even when the
    // new effective analytics choice is false. Pause those without loading a vendor.
    pendingAnalyticsCleanup = regionalLookupPending() && mayUseRegionalAnalyticsDefault() && probeStorageWrites() === null;
    stopRevokedServices({ advertising: legacy === 'accepted' || isGlobalPrivacyControlEnabled(), analytics: !pendingAnalyticsCleanup && !getEffectiveConsent().analytics });
    reconcile();
    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === AD_PERSONALIZATION_KEY || event.key === 'cookie-consent' || event.key === null) {
        synchronizeConsentStorageEvent(event);
        reconcile();
      }
    };
    const onOpen = (event: Event) => {
      const effective = getEffectiveConsent();
      explicitlyOpen.current = true;
      advertisingEdited.current = false;
      analyticsEdited.current = false;
      personalizationEdited.current = false;
      setShowDetails(true);
      opener.current = (event as CustomEvent<{ opener?: HTMLElement }>).detail?.opener ?? null;
      setAdvertising(effective.advertising || canRequestGoogleAds());
      setAnalytics(effective.analytics);
      setPersonalization(adPersonalizationDeadline() !== null);
      setVisible(true);
      ref.current?.focus();
    };
    const onEuropeanChoice = () => {
      if (lastDelivery.current && !canRequestGoogleAds()) {
        stopRevokedServices({ advertising: true, analytics: false }, { ...getEffectiveConsent(), advertising: false });
      }
      reconcile();
      window.dispatchEvent(new Event(CONSENT_EFFECTIVE_CHANGED_EVENT));
    };
    window.addEventListener(EUROPEAN_AD_DECISION_CHANGED, onEuropeanChoice);
    window.addEventListener('storage', onStorage);
    window.addEventListener(CONSENT_CHANGED_EVENT, reconcile);
    window.addEventListener(CONSENT_OPEN_EVENT, onOpen);
    window.addEventListener('focus', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    return () => {
      mounted = false;
      window.clearTimeout(expiryTimer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CONSENT_CHANGED_EVENT, reconcile);
      window.removeEventListener(CONSENT_OPEN_EVENT, onOpen);
      window.removeEventListener(EUROPEAN_AD_DECISION_CHANGED, onEuropeanChoice);
      window.removeEventListener('focus', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
    };
  }, []);

  // Keep one region inside an open rules dialog's existing focus scope.
  useEffect(() => {
    if (!visible) return;
    const selector = '[data-dukb-help-cookie-choices]';
    let target = document.querySelector<HTMLElement>(selector);
    setHelpTarget(target);
    const syncTarget = () => {
      const next = document.querySelector<HTMLElement>(selector);
      if (next === target) return;
      target = next;
      // Fill the new host in this mutation delivery, before the dialog can paint empty.
      if (next) flushSync(() => setHelpTarget(next));
      else setHelpTarget(null);
    };
    const observer = new MutationObserver(records => {
      if (target && !target.isConnected) { syncTarget(); return; }
      // Ordinary score and card updates cannot move the rules dialog's host.
      for (const record of records) for (const node of record.addedNodes) {
        if (node instanceof Element && (node.matches(selector) || node.querySelector(selector))) {
          syncTarget();
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [visible]);
  const insideHelp = !!helpTarget?.isConnected;
  const inlineNotice = inline && !insideHelp;
  const waitingForRules = waitForRulesHost && !insideHelp;

  useEffect(() => {
    if (!visible || insideHelp || inlineNotice) return;
    document.body.dataset.consentPending = '1';
    const el = ref.current;
    const measure = () => document.body.style.setProperty('--dukb-consent-height', `${el?.getBoundingClientRect().height ?? 230}px`);
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (el) observer?.observe(el);
    return () => {
      delete document.body.dataset.consentPending;
      document.body.style.removeProperty('--dukb-consent-height');
      observer?.disconnect();
    };
  }, [visible, insideHelp, inlineNotice]);

  useEffect(() => {
    if (!visible || waitingForRules) return;
    const el = ref.current;
    if (!el) return;
    const unhide = () => { if (el.getAttribute('aria-hidden') !== null) el.removeAttribute('aria-hidden'); };
    unhide();
    const observer = new MutationObserver(unhide);
    observer.observe(el, { attributes: true, attributeFilter: ['aria-hidden'] });
    return () => observer.disconnect();
  }, [visible, helpTarget, waitingForRules]);

  const save = (choice: ConsentPurposes, scope: 'both' | 'advertising' | 'analytics' | 'european-analytics' | 'personalization' = 'both', personalized?: boolean) => {
    explicitlyOpen.current = false;
    advertisingEdited.current = false;
    analyticsEdited.current = false;
    personalizationEdited.current = false;
    // Move focus before removing the chosen button. First-visit help has
    // no settings opener, and the player is still reading the instructions.
    if (insideHelp && !opener.current && ref.current?.contains(document.activeElement)) {
      helpTarget?.closest<HTMLElement>('[role="region"][aria-label="Game instructions"]')?.focus({ preventScroll: true });
    }
    setShowDetails(false);
    setVisible(false);
    if (personalized !== undefined) saveAdPersonalizationChoice(personalized, scope === 'personalization');
    if (scope === 'analytics') saveAnalyticsChoice(choice.analytics);
    else if (scope === 'european-analytics') saveAnalyticsWithEuropeanAdChoice(choice.analytics);
    else if (scope === 'advertising') saveAdvertisingChoice(choice.advertising);
    else if (scope === 'both') saveConsentPreferences(choice);
    if (!pendingRevoked.current.advertising && !pendingRevoked.current.analytics) opener.current?.focus({ preventScroll: !inlineNotice });
  };
  const saveForm = () => {
    const draft = { advertising, analytics };
    const personalized = personalizationEdited.current ? advertising && personalization : undefined;
    if (personalized !== undefined && !advertisingEdited.current && !analyticsEdited.current) {
      save(draft, 'personalization', personalized);
      return;
    }
    if (!advertisingEdited.current && usesEuropeanAdChoice()) { save(draft, 'european-analytics', personalized); return; }
    if (!advertisingEdited.current && analyticsEdited.current) { save(draft, 'analytics', personalized); return; }
    const keepAnalytics = !analyticsEdited.current && (hasRegionalAnalyticsDefault() ||
      (preferences !== null && analytics === getEffectiveConsent().analytics));
    save(draft, keepAnalytics ? 'advertising' : 'both', personalized);
  };
  const cancel = () => {
    explicitlyOpen.current = false;
    advertisingEdited.current = false;
    analyticsEdited.current = false;
    personalizationEdited.current = false;
    setShowDetails(false);
    setVisible(false);
    opener.current?.focus({ preventScroll: !inlineNotice });
  };
  if (!visible || waitingForRules) return null;

  const compact = compactInitial && !showDetails && !insideHelp && !pendingReload;
  const buttonPadding = inlineNotice || compact ? 'px-2 sm:px-4' : 'px-4';
  const region = (
    <div
      ref={el => {
        ref.current = el;
        if (el && !compact && !el.dataset.dukbFocused && (!inlineNotice || explicitlyOpen.current)) {
          el.dataset.dukbFocused = '1';
          el.focus();
        }
      }}
      role="region"
      aria-label="Cookie choices"
      tabIndex={-1}
      data-site-chrome=""
      data-game-consent-inline={inlineNotice ? '' : undefined}
      className={insideHelp
        ? 'pointer-events-auto rounded-xl border border-border p-3 bg-card'
        : inlineNotice
          ? 'border-b border-border bg-card p-3'
          : `fixed bottom-0 left-0 right-0 z-[60] pointer-events-auto max-h-[60dvh] overflow-y-auto ${compact ? 'p-3' : 'p-4'} bg-card border-t border-border shadow-lg`}
    >
      <div className={`max-w-3xl mx-auto ${compact ? 'space-y-2' : 'space-y-3'} text-sm text-muted-foreground`}>
        {/* Reserve the narrow inline layout's extra text line before Inter arrives. */}
        <p className={inlineNotice ? 'max-[369px]:min-h-[3.75rem]' : undefined}>
          {renewal ? 'Choose whether to allow advertising for the next 30 days. This choice only changes advertising.'
            : hasRegionalAdDefault() && mayUseRegionalDefault()
            ? (hasRegionalAnalyticsDefault() ? 'Advertising and Google Analytics can start in your region. Turn either off here.' : 'Advertising can start in your region. Google Analytics is a separate choice.')
            : ANALYTICS_READY ? COOKIE_CHOICE_INTRO : ADVERTISING_ONLY_INTRO}{' '}
          {!renewal && (hasRegionalAdDefault() ? 'You can change your choices here at any time.' : COOKIE_CHOICE_DURATION)}{' '}
          <Link to="/privacy" data-google-vignette="false" className="underline hover:text-foreground font-medium">Learn more</Link>
        </p>
        {!compact && !renewal && <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="inline-flex min-h-11 items-center gap-2 text-foreground">
            <input type="checkbox" checked={advertising && !gpc} disabled={gpc || pendingReload} onChange={event => { explicitlyOpen.current = true; advertisingEdited.current = true; setAdvertising(event.target.checked); }} />
            Advertising
          </label>
          {ANALYTICS_READY ? <label className="inline-flex min-h-11 items-center gap-2 text-foreground">
            <input type="checkbox" checked={analytics && !gpc} disabled={gpc || pendingReload} onChange={event => { explicitlyOpen.current = true; analyticsEdited.current = true; setAnalytics(event.target.checked); }} />
            Google Analytics
          </label> : <p data-analytics-paused-status="">
            <strong>Google Analytics is paused.</strong> Lovable still measures basic visits.
          </p>}
        </div>}
        {showDetails && !renewal && <div>
          <label className="inline-flex min-h-11 items-center gap-2 text-foreground">
            <input type="checkbox" checked={advertising && personalization && !gpc} disabled={gpc || pendingReload || !advertising}
              onChange={event => { personalizationEdited.current = true; setPersonalization(event.target.checked); }} />
            Personalized ads
          </label>
          <p>Choose whether Google may use data about your activity to select ads for you for up to 30 days. Save choices to apply this setting.</p>
        </div>}
        {gpc && <p>Your browser's Global Privacy Control keeps advertising and Google Analytics off.</p>}
        {regionalLookupFailed() && <p>We couldn't confirm your region, so ads are off for this visit.</p>}
        {getAdvertisingRegion() === 'europe' && <p>Ads stay off until Google's European consent message confirms your choice.</p>}
        {showDetails && !insideHelp && (preferences?.advertising || (getAdvertisingRegion() === 'europe' && mayUseRegionalDefault())) && !gpc && !pendingReload && <GoogleAdConsentReview />}
        {pendingReload && <p role="status">{ANALYTICS_READY ? 'Your updated choices apply to this visit.' : 'Advertising is off for this visit.'} Save your game or allow site storage, then choose Save choices to refresh. Already-loaded vendor code may keep running until then.</p>}
        <div className={inlineNotice || compact
          ? `grid ${renewal ? 'grid-cols-2' : 'grid-cols-3'} gap-2 sm:flex sm:flex-wrap sm:items-center ${inlineNotice ? 'max-[358px]:min-h-[3.5rem] [&>button]:break-words' : ''}`
          : 'flex flex-wrap items-center gap-2'}>
          <button type="button" onClick={() => save({ advertising: false, analytics: false }, renewal ? 'advertising' : 'both')} className={`min-h-11 ${buttonPadding} py-2 rounded-lg border border-border text-foreground font-medium hover:bg-muted transition-colors`}>{renewal ? 'Keep advertising off' : 'Reject all'}</button>
          <button type="button" disabled={pendingReload} onClick={() => save({ advertising: true, analytics: ANALYTICS_READY }, renewal ? 'advertising' : 'both')} className={`min-h-11 ${buttonPadding} py-2 rounded-lg border border-border text-foreground font-medium hover:bg-muted transition-colors`}>{renewal ? 'Allow advertising' : 'Accept all'}</button>
          {!renewal && (compact
            ? <button type="button" onClick={() => { explicitlyOpen.current = true; setShowDetails(true); }} className={`min-h-11 ${buttonPadding} py-2 rounded-lg border border-border text-foreground font-medium hover:bg-muted transition-colors`}>Manage choices</button>
            : <button type="button" onClick={saveForm} className={`min-h-11 ${buttonPadding} py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity`}>Save choices</button>)}
          {!renewal && (preferences || explicitlyOpen.current) && !pendingReload && <button type="button" onClick={cancel} className={`min-h-11 ${buttonPadding} py-2 underline hover:text-foreground`}>Cancel</button>}
        </div>
      </div>
    </div>
  );
  return inlineNotice ? region : createPortal(region, insideHelp ? helpTarget! : document.body);
}
